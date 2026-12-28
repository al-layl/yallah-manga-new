#include "engine.h"
#include <onnxruntime_cxx_api.h>
#include <zlib.h>
#include <algorithm>
#include <array>
#include <atomic>
#include <cmath>
#include <cstdlib>
#include <cstring>
#include <exception>
#include <fstream>
#include <limits>
#include <map>
#include <memory>
#include <mutex>
#include <shared_mutex>
#include <stdexcept>
#include <string>
#include <thread>
#include <vector>

namespace {

thread_local std::string problem;
std::shared_mutex guard; // models come and go while others are being used
std::map<std::string, std::unique_ptr<Ort::Session>> sessions;

Ort::Env &env() { static Ort::Env one(ORT_LOGGING_LEVEL_ERROR, "yalla"); return one; }
int cores() { return std::max(1u, std::thread::hardware_concurrency()); }

std::vector<uint8_t> loaded(const char *const *parts, int count, size_t size) {
  std::vector<uint8_t> all;
  for (int i = 0; i < count; i++) {
    std::ifstream file(parts[i], std::ios::binary | std::ios::ate);
    if (!file) throw std::runtime_error(std::string("missing ") + parts[i]);
    const auto n = static_cast<size_t>(file.tellg());
    const auto at = all.size();
    all.resize(at + n);
    file.seekg(0);
    if (!file.read(reinterpret_cast<char *>(all.data() + at), n)) throw std::runtime_error(std::string("unreadable ") + parts[i]);
  }
  if (!size || all.size() == size) return all;
  std::vector<uint8_t> out(size);
  z_stream z{};
  if (inflateInit2(&z, 15 + 32) != Z_OK) throw std::runtime_error("unpacking");
  z.next_in = all.data(); z.avail_in = static_cast<uInt>(all.size());
  z.next_out = out.data(); z.avail_out = static_cast<uInt>(out.size());
  const int code = inflate(&z, Z_FINISH);
  const auto got = z.total_out;
  inflateEnd(&z);
  if (code != Z_STREAM_END || got != size) throw std::runtime_error("damaged model");
  return out;
}

Ort::Session &session(const char *name) {
  const auto found = sessions.find(name);
  if (found == sessions.end()) throw std::runtime_error(std::string(name) + " is not loaded");
  return *found->second;
}

/// Reads a request piece by piece and never past its end.
struct In {
  const uint8_t *at, *end;
  uint32_t u32() { uint32_t v; take(&v, 4); return v; }
  const uint8_t *skip(size_t n) { if (static_cast<size_t>(end - at) < n) throw std::runtime_error("short request"); const auto *p = at; at += n; return p; }
  void take(void *to, size_t n) { std::memcpy(to, skip(n), n); }
};
struct Out {
  std::vector<uint8_t> bytes;
  void put(const void *from, size_t n) { const auto *p = static_cast<const uint8_t *>(from); bytes.insert(bytes.end(), p, p + n); }
  void u32(uint32_t v) { put(&v, 4); }
  uint8_t *give(size_t *size) { auto *p = static_cast<uint8_t *>(std::malloc(std::max<size_t>(1, bytes.size()))); if (p) std::memcpy(p, bytes.data(), bytes.size()); *size = bytes.size(); return p; }
};

/// Does `count` jobs on a few threads. The first thing that goes wrong is passed on.
template <typename Job> void share(size_t count, int hands, Job job) {
  std::atomic<size_t> next{0};
  std::exception_ptr failed;
  std::mutex lock;
  std::vector<std::thread> team;
  const auto work = [&] {
    for (size_t i; (i = next++) < count;) {
      try { job(i); } catch (...) { std::lock_guard<std::mutex> hold(lock); if (!failed) failed = std::current_exception(); next = count; }
    }
  };
  for (int i = 1; i < std::min<int>(hands, static_cast<int>(count)); i++) team.emplace_back(work);
  work();
  for (auto &t : team) t.join();
  if (failed) std::rethrow_exception(failed);
}

template <typename Work> uint8_t *guarded(size_t *out, Work work) {
  *out = 0;
  try { std::shared_lock<std::shared_mutex> hold(guard); Out answer; work(answer); return answer.give(out); }
  catch (const std::exception &e) { problem = e.what(); return nullptr; }
  catch (...) { problem = "unknown"; return nullptr; }
}

const Ort::MemoryInfo &memory() { static Ort::MemoryInfo one = Ort::MemoryInfo::CreateCpu(OrtArenaAllocator, OrtMemTypeDefault); return one; }
template <typename T> Ort::Value tensor(std::vector<T> &data, const std::vector<int64_t> &dims) { return Ort::Value::CreateTensor<T>(memory(), data.data(), data.size(), dims.data(), dims.size()); }

struct Names {
  std::vector<std::string> in, out;
  explicit Names(Ort::Session &s) {
    Ort::AllocatorWithDefaultOptions a;
    for (size_t i = 0; i < s.GetInputCount(); i++) in.emplace_back(s.GetInputNameAllocated(i, a).get());
    for (size_t i = 0; i < s.GetOutputCount(); i++) out.emplace_back(s.GetOutputNameAllocated(i, a).get());
  }
};

/// Pixels to the numbers a picture model wants: blue, green, red, one plane after the other.
std::vector<float> planes(const uint8_t *px, size_t n, const std::array<float, 3> &mean, const std::array<float, 3> &spread) {
  std::vector<float> data(n * 3);
  for (size_t c = 0; c < 3; c++) for (size_t i = 0; i < n; i++) data[c * n + i] = (px[i * 4 + 2 - c] / 255.f - mean[c]) / spread[c];
  return data;
}

/* ---- Spoken Arabic: the same search as dialect-worker.js, so both give the same wording ---- */

constexpr int END = 0, PAD = 2, LONGEST = 96, BEAMS = 4, HEADS = 8, DEPTH = 64;
struct Said { std::vector<int32_t> row; double score; };

std::vector<Said> say(const std::vector<int64_t> &ids) {
  const auto width = static_cast<int64_t>(ids.size());
  auto pieces = ids;
  std::vector<int64_t> ones(ids.size(), 1);
  const char *inE[] = {"input_ids", "attention_mask"};
  const char *outE[] = {"last_hidden_state"};
  std::vector<Ort::Value> give;
  give.push_back(tensor(pieces, {1, width}));
  give.push_back(tensor(ones, {1, width}));
  auto heard = session("encoder").Run(Ort::RunOptions{nullptr}, inE, give.data(), 2, outE, 1);
  const auto dims = heard[0].GetTensorTypeAndShapeInfo().GetShape();
  const auto *one = heard[0].GetTensorData<float>();
  const size_t each = static_cast<size_t>(dims[1] * dims[2]);
  std::vector<float> many(each * BEAMS);
  for (int b = 0; b < BEAMS; b++) std::copy(one, one + each, many.begin() + b * each);
  std::vector<int64_t> mask(BEAMS * width, 1);

  auto &decoder = session("decoder");
  static const Names names(decoder);
  std::vector<const char *> inD, outD;
  for (const auto &n : names.in) inD.push_back(n.c_str());
  for (const auto &n : names.out) outD.push_back(n.c_str());
  // What was said so far, kept for each layer: name -> numbers and their shape.
  struct Kept { std::vector<float> data; std::vector<int64_t> dims; };
  std::map<std::string, Kept> past;
  for (const auto &n : names.in) if (n.rfind("past_key_values.", 0) == 0) past[n] = {std::vector<float>(BEAMS * HEADS * DEPTH), {BEAMS, HEADS, 1, DEPTH}};

  struct Beam { std::vector<int32_t> row; double sum; int32_t last; };
  const double none = -std::numeric_limits<double>::infinity();
  std::vector<Beam> beams;
  for (int i = 0; i < BEAMS; i++) beams.push_back({{}, i ? none : 0.0, PAD});
  std::vector<Said> done;
  const int most = std::min<int>(LONGEST, static_cast<int>(width) * 3 + 8);
  for (int step = 0; step < most; step++) {
    std::vector<int64_t> last;
    for (const auto &b : beams) last.push_back(b.last);
    bool cached = step > 0;
    const int64_t single = 1;
    std::vector<Ort::Value> feeds;
    for (const auto &n : names.in) {
      if (n == "input_ids") feeds.push_back(tensor(last, {BEAMS, 1}));
      else if (n == "encoder_attention_mask") feeds.push_back(tensor(mask, {BEAMS, width}));
      else if (n == "encoder_hidden_states") feeds.push_back(tensor(many, {BEAMS, width, dims[2]}));
      else if (n == "use_cache_branch") feeds.push_back(Ort::Value::CreateTensor<bool>(memory(), &cached, 1, &single, 1));
      else { auto &k = past.at(n); feeds.push_back(tensor(k.data, k.dims)); }
    }
    auto answer = decoder.Run(Ort::RunOptions{nullptr}, inD.data(), feeds.data(), feeds.size(), outD.data(), outD.size());
    size_t at = 0;
    while (names.out[at] != "logits") at++;
    const auto size = static_cast<int>(answer[at].GetTensorTypeAndShapeInfo().GetShape()[2]);
    const auto *logits = answer[at].GetTensorData<float>();

    struct Next { int from; int32_t id; double sum; };
    std::vector<Next> next;
    for (int b = 0; b < BEAMS; b++) {
      if (beams[b].sum == none) continue;
      const float *row = logits + static_cast<size_t>(b) * size;
      const double top = *std::max_element(row, row + size);
      double total = 0;
      for (int id = 0; id < size; id++) total += std::exp(row[id] - top);
      const double less = top + std::log(total);
      std::vector<std::pair<float, int>> best;
      for (int id = 0; id < size; id++) {
        if (id == PAD) continue;
        if (best.size() < BEAMS + 1) best.emplace_back(row[id], id);
        else if (row[id] > best[BEAMS].first) best[BEAMS] = {row[id], id};
        else continue;
        std::stable_sort(best.begin(), best.end(), [](const auto &x, const auto &y) { return x.first > y.first; });
      }
      for (const auto &[v, id] : best) next.push_back({b, id, beams[b].sum + v - less});
    }
    std::stable_sort(next.begin(), next.end(), [](const Next &x, const Next &y) { return x.sum > y.sum; });
    std::vector<Beam> going;
    std::vector<int> order;
    for (const auto &n : next) {
      if (n.id == END) { if (going.size() < BEAMS) done.push_back({beams[n.from].row, n.sum / (step + 1)}); }
      else if (going.size() < BEAMS) { auto row = beams[n.from].row; row.push_back(n.id); going.push_back({row, n.sum, n.id}); order.push_back(n.from); }
      if (going.size() == BEAMS) break;
    }
    if (done.size() >= BEAMS || going.empty()) { beams = going.empty() ? beams : going; break; }
    while (going.size() < BEAMS) { going.push_back({going[0].row, none, going[0].last}); order.push_back(order[0]); }
    for (size_t i = 0; i < names.out.size(); i++) {
      const auto &n = names.out[i];
      if (n.rfind("present.", 0) != 0) continue;
      const bool ears = n.find(".encoder.") != std::string::npos;
      if (ears && step) continue; // what was heard does not change
      auto &k = past.at("past_key_values." + n.substr(8));
      k.dims = answer[i].GetTensorTypeAndShapeInfo().GetShape();
      const size_t count = answer[i].GetTensorTypeAndShapeInfo().GetElementCount();
      const auto *from = answer[i].GetTensorData<float>();
      const size_t part = count / BEAMS;
      k.data.resize(count);
      for (int b = 0; b < BEAMS; b++) std::copy(from + (ears ? b : order[b]) * part, from + ((ears ? b : order[b]) + 1) * part, k.data.begin() + b * part);
    }
    beams = going;
  }
  if (done.empty()) for (const auto &b : beams) if (b.sum != none && !b.row.empty()) done.push_back({b.row, b.sum / b.row.size()});
  std::stable_sort(done.begin(), done.end(), [](const Said &x, const Said &y) { return x.score > y.score; });
  return done;
}

} // namespace

int yalla_open(const char *name, const char *const *parts, int count, size_t size) {
  try {
    {
      std::shared_lock<std::shared_mutex> hold(guard);
      if (sessions.count(name)) return 0;
    }
    const auto bytes = loaded(parts, count, size);
    Ort::SessionOptions options;
    const std::string what = name;
    // One page is searched at a time, with every fast core. Strips and sentences are shared out instead, a core each.
    options.SetIntraOpNumThreads(what == "find" ? std::min(4, cores()) : what == "read" ? 1 : 2);
    options.SetGraphOptimizationLevel(GraphOptimizationLevel::ORT_ENABLE_ALL);
    options.AddConfigEntry("session.intra_op.allow_spinning", "0"); // waiting must not drain the battery
    auto made = std::make_unique<Ort::Session>(env(), bytes.data(), bytes.size(), options);
    std::unique_lock<std::shared_mutex> hold(guard);
    sessions.emplace(what, std::move(made));
    return 0;
  } catch (const std::exception &e) { problem = e.what(); return -1; } catch (...) { problem = "unknown"; return -1; }
}

void yalla_close(void) { std::unique_lock<std::shared_mutex> hold(guard); sessions.clear(); }

uint8_t *yalla_find(const uint8_t *data, size_t size, size_t *out) {
  return guarded(out, [&](Out &answer) {
    In in{data, data + size};
    const size_t w = in.u32(), h = in.u32();
    if (!w || !h || w > 8192 || h > 8192) throw std::runtime_error("odd size");
    auto px = planes(in.skip(w * h * 4), w * h, {0.485f, 0.456f, 0.406f}, {0.229f, 0.224f, 0.225f});
    auto &s = session("find");
    static const Names names(s);
    const char *i[] = {names.in[0].c_str()}, *o[] = {names.out[0].c_str()};
    auto give = tensor(px, {1, 3, static_cast<int64_t>(h), static_cast<int64_t>(w)});
    auto got = s.Run(Ort::RunOptions{nullptr}, i, &give, 1, o, 1);
    answer.put(got[0].GetTensorData<float>(), got[0].GetTensorTypeAndShapeInfo().GetElementCount() * 4);
  });
}

uint8_t *yalla_read(const uint8_t *data, size_t size, size_t *out) {
  return guarded(out, [&](Out &answer) {
    In in{data, data + size};
    const size_t n = in.u32();
    if (n > 4096) throw std::runtime_error("too many");
    std::vector<std::pair<size_t, const uint8_t *>> strips;
    for (size_t i = 0; i < n; i++) { const size_t w = in.u32(); if (!w || w > 8192) throw std::runtime_error("odd size"); strips.emplace_back(w, in.skip(w * 48 * 4)); }
    auto &s = session("read");
    static const Names names(s);
    std::vector<Out> each(n);
    share(n, std::min(5, cores()), [&](size_t k) {
      const auto [w, px] = strips[k];
      auto numbers = planes(px, w * 48, {0.5f, 0.5f, 0.5f}, {0.5f, 0.5f, 0.5f});
      const char *i[] = {names.in[0].c_str()}, *o[] = {names.out[0].c_str()};
      auto give = tensor(numbers, {1, 3, 48, static_cast<int64_t>(w)});
      auto got = s.Run(Ort::RunOptions{nullptr}, i, &give, 1, o, 1);
      const auto dims = got[0].GetTensorTypeAndShapeInfo().GetShape();
      each[k].u32(static_cast<uint32_t>(dims[1])); each[k].u32(static_cast<uint32_t>(dims[2]));
      each[k].put(got[0].GetTensorData<float>(), static_cast<size_t>(dims[1] * dims[2]) * 4);
    });
    for (const auto &e : each) answer.put(e.bytes.data(), e.bytes.size());
  });
}

uint8_t *yalla_say(const uint8_t *data, size_t size, size_t *out) {
  return guarded(out, [&](Out &answer) {
    In in{data, data + size};
    const size_t n = in.u32();
    if (n > 4096) throw std::runtime_error("too many");
    std::vector<std::vector<int64_t>> lines(n);
    for (auto &line : lines) { const size_t k = in.u32(); if (!k || k > 512) throw std::runtime_error("odd length"); for (size_t i = 0; i < k; i++) line.push_back(static_cast<int32_t>(in.u32())); }
    std::vector<std::vector<Said>> all(n);
    share(n, std::max(1, std::min(4, cores() / 2)), [&](size_t i) { all[i] = say(lines[i]); });
    for (const auto &ways : all) {
      answer.u32(static_cast<uint32_t>(ways.size()));
      for (const auto &w : ways) { const auto score = static_cast<float>(w.score); answer.put(&score, 4); answer.u32(static_cast<uint32_t>(w.row.size())); answer.put(w.row.data(), w.row.size() * 4); }
    }
  });
}

void yalla_free(uint8_t *data) { std::free(data); }
const char *yalla_problem(void) { return problem.c_str(); }
