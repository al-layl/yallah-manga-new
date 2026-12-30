#include "brain.h"
#if __has_include(<llama/llama.h>)
#include <llama/llama.h>
#else
#include "llama.h"
#endif
#if __APPLE__
#include <TargetConditionals.h>
#endif
#include <algorithm>
#include <cstdio>
#include <atomic>
#include <chrono>
#include <cmath>
#include <mutex>
#include <string>
#include <thread>
#include <vector>

namespace {
std::mutex one; // one question at a time
std::atomic<bool> hush{false}, halt{false};
llama_model *model = nullptr;
llama_context *mind = nullptr;
std::vector<llama_token> told; // what the model has read so far
std::string problem;
double took[3] = {0, 0, 0};
bool whole = false; // the last answer came to its own end
std::atomic<int> slack{0}; // rest after each piece of work, in hundredths of the time it took
double now() { return std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now().time_since_epoch()).count(); }

void forget() {
  if (mind) llama_free(mind);
  if (model) llama_model_free(model);
  mind = nullptr; model = nullptr; told.clear();
}
/// Lets the chip idle for a share of the time it just worked, so that a warm phone can lose its heat.
void breathe(double worked) {
  const int share = slack;
  if (share > 0) std::this_thread::sleep_for(std::chrono::microseconds((long long) (std::min(worked, 2000.0) * share * 10)));
}
/// Reads tokens from `from` on. The last one's odds are what the answer starts from. `told` keeps what was read, also when it is stopped.
bool read(const std::vector<llama_token> &all, size_t from) {
  const int step = 256;
  for (size_t at = from; at < all.size(); at += step) {
    if (hush) return false;
    const int n = (int) std::min<size_t>(step, all.size() - at);
    const double began = now();
    if (llama_decode(mind, llama_batch_get_one(const_cast<llama_token *>(all.data() + at), n)) != 0) return false;
    told.insert(told.end(), all.begin() + (long) at, all.begin() + (long) at + n);
    llama_synchronize(mind); // a graphics chip says yes before it has done the work: without this there is nothing to time, and nothing to stop
    breathe(now() - began);
  }
  return true;
}
} // namespace

const char *yalla_brain_problem(void) { return problem.c_str(); }
int yalla_brain_ready(void) { return mind != nullptr; }
void yalla_brain_hush(void) { hush = true; }
void yalla_brain_fresh(void) { hush = halt.load(); }
int yalla_brain_whole(void) { return whole; }
void yalla_brain_ease(int hundredths) { slack = std::clamp(hundredths, 0, 400); }
void yalla_brain_stop(void) { halt = true; hush = true; }
void yalla_brain_took(double out[3]) { for (int i = 0; i < 3; i++) out[i] = took[i]; }
void yalla_brain_close(void) { hush = true; std::lock_guard<std::mutex> hold(one); forget(); hush = false; halt = false; }

int yalla_brain_open(const char *path, int room) {
  std::lock_guard<std::mutex> hold(one);
  if (mind) return 0;
  if (halt) { problem = "stopped"; return -1; }
  static std::once_flag begun;
  std::call_once(begun, [] { llama_log_set([](ggml_log_level level, const char *text, void *) { if (level >= GGML_LOG_LEVEL_ERROR) fputs(text, stderr); }, nullptr); llama_backend_init(); });
  auto how = llama_model_default_params();
#if TARGET_OS_SIMULATOR
  how.n_gpu_layers = 0; // the simulator's graphics chip gives wrong answers
#else
  how.n_gpu_layers = 99;
#endif
  // Read from the file as it is needed, so iOS can take pages back instead of ending the app.
  how.load_mode = LLAMA_LOAD_MODE_MMAP;
  how.lazy_mode = LLAMA_LAZY_MODE_ON; // a table of more than a gigabyte, of which a page needs a few rows
#if __APPLE__
  how.use_extra_bufts = false; // no second copy of the weights in another order
#endif
  how.progress_callback = [](float, void *) { return !halt; };
  model = llama_model_load_from_file(path, how);
  if (!model || halt) { problem = halt ? "stopped" : "the model did not load"; forget(); return -1; }
  auto as = llama_context_default_params();
  as.n_ctx = room; as.n_batch = 256; as.n_ubatch = 256; as.n_seq_max = 1;
  as.n_outputs_max = 1; // only the last word's odds are ever asked for. Room for all of them would be a quarter of a gigabyte
  // The big cores only: the small ones slow the others down and warm the phone. With a graphics chip they hardly matter.
  const int cores = (int) std::thread::hardware_concurrency();
#if TARGET_OS_IPHONE && !TARGET_OS_SIMULATOR
  // The graphics chip does the work. The threads only fetch rows of the word table and wait, and a waiting one spins.
  as.n_threads = as.n_threads_batch = 2;
#else
  as.n_threads = as.n_threads_batch = cores <= 2 ? cores : cores <= 6 ? 2 : 4;
#endif
  as.swa_full = true; // so that the start of a question can be kept for the next one
  as.no_perf = true;
  mind = llama_init_from_model(model, as);
  if (!mind || halt) { problem = halt ? "stopped" : "not enough memory for the model"; forget(); return -1; }
  hush = false;
  return 0;
}

int yalla_brain_ask(const char *question, const char *shape, int most, yalla_brain_word word, void *who) {
  std::lock_guard<std::mutex> hold(one);
  whole = false;
  if (!mind) { problem = "no model"; return -1; }
  if (hush) { problem = "stopped"; return -1; }
  const auto *words = llama_model_get_vocab(model);
  const std::string text = question;
  std::vector<llama_token> ask(text.size() + 8);
  const int size = llama_tokenize(words, text.data(), (int) text.size(), ask.data(), (int) ask.size(), true, true);
  if (size <= 0) { problem = "the question could not be read"; return -1; }
  ask.resize(size);
  const int room = (int) llama_n_ctx(mind);
  if (size + 16 > room) { problem = "the question is too long"; return -1; }
  most = std::min(most, room - size - 1);

  // The rules and the names are the same for every page, so they are read once.
  size_t same = 0;
  while (same < told.size() && same + 1 < ask.size() && told[same] == ask[same]) same++;
  if (same < told.size() && !llama_memory_seq_rm(llama_get_memory(mind), 0, (llama_pos) same, -1)) { llama_memory_clear(llama_get_memory(mind), true); same = 0; }
  told.resize(same);
  const double began = now();
  if (!read(ask, same)) {
    if (hush) { problem = "stopped"; return -1; } // what it has read so far is still good for the next question
    llama_memory_clear(llama_get_memory(mind), true); told.clear(); problem = "the model stopped reading"; return -1;
  }
  took[0] = now() - began; took[2] = (double) (ask.size() - same);

  llama_sampler *form = nullptr;
  if (shape && *shape && !(form = llama_sampler_init_grammar(words, shape, "root"))) { problem = "the shape of the answer is wrong"; return -1; }
  const int many = llama_vocab_n_tokens(words);
  std::vector<llama_token_data> odds;
  // The likeliest word, if the shape allows it. Only when it does not is every other word tried, which is slow.
  auto choose = [&]() -> llama_token {
    float *score = llama_get_logits_ith(mind, -1);
    // Stuck on the same few words: “very very very very”. The one that would go round again is not allowed.
    const size_t end = told.size(), wrote = end - ask.size();
    for (size_t turn = 1; turn <= 6 && turn * 4 <= wrote; turn++) {
      bool round = true;
      for (size_t k = 1; k <= turn * 3 && round; k++) round = told[end - k] == told[end - k - turn];
      if (round) score[told[end - turn]] = -INFINITY;
    }
    llama_token best = (llama_token) (std::max_element(score, score + many) - score);
    if (!form) return best;
    llama_token_data alone{best, score[best], 0};
    llama_token_data_array just{&alone, 1, -1, false};
    llama_sampler_apply(form, &just);
    if (std::isfinite(alone.logit)) return best;
    odds.resize(many);
    for (int i = 0; i < many; i++) odds[i] = {i, score[i], 0};
    llama_token_data_array all{odds.data(), odds.size(), -1, false};
    llama_sampler_apply(form, &all);
    float top = -INFINITY; best = LLAMA_TOKEN_NULL;
    for (const auto &o : odds) if (o.logit > top) { top = o.logit; best = o.id; }
    return best;
  };
  int made = 0;
  const double wrote = now();
  bool fine = true;
  while (made < most && !hush) {
    llama_token next = choose();
    if (next == LLAMA_TOKEN_NULL || llama_vocab_is_eog(words, next)) { whole = next != LLAMA_TOKEN_NULL; break; }
    const double step = now();
    if (form) llama_sampler_accept(form, next);
    char piece[256];
    const int n = llama_token_to_piece(words, next, piece, sizeof piece, 0, false);
    made++;
    if (n > 0 && word && !word(who, piece, (size_t) n)) break;
    if (llama_decode(mind, llama_batch_get_one(&next, 1)) != 0) { problem = "the model stopped writing"; fine = false; break; }
    told.push_back(next);
    llama_synchronize(mind);
    breathe(now() - step);
  }
  took[1] = now() - wrote;
  if (form) llama_sampler_free(form);
  if (!fine) { llama_memory_clear(llama_get_memory(mind), true); told.clear(); return -1; }
  return made;
}
