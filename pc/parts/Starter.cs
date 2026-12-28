// Hakoon's PC starter. Two jobs, nothing else:
//   1. hands the app's files to devices on the home network
//   2. passes the app's own requests on to libraries, reading lists and Anki (the "relay")
// It answers only private addresses, and the relay only with the key made fresh at each start.
// Written for the C# 5 compiler that comes with Windows.
using System;
using System.Collections.Generic;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text;
using System.Threading;

public static class YallaStarter
{
    static string root, key, phoneAddress;
    static readonly Dictionary<string, string> Types = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase) {
        {".html","text/html; charset=utf-8"},{".css","text/css; charset=utf-8"},{".js","text/javascript; charset=utf-8"},{".mjs","text/javascript; charset=utf-8"},
        {".json","application/json; charset=utf-8"},{".webmanifest","application/manifest+json"},{".wasm","application/wasm"},{".png","image/png"},{".jpg","image/jpeg"},{".webp","image/webp"},{".bin","application/octet-stream"} };
    static readonly HashSet<string> Passed = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { "Authorization", "X-API-Key" };

    public static string HomeAddress()
    {
        try {
            using (var s = new Socket(AddressFamily.InterNetwork, SocketType.Dgram, ProtocolType.Udp)) {
                s.Connect("192.0.2.1", 9); // sends nothing; it only asks Windows which network card it would use
                return ((IPEndPoint)s.LocalEndPoint).Address.ToString();
            }
        } catch { return "127.0.0.1"; }
    }

    const string Version = "2026-12-28";

    /// What is already answering on a port: "" for nothing of ours, "same" for this version, "old" for another Hakoon.
    public static string Running(int port)
    {
        try {
            var ask = (HttpWebRequest)WebRequest.Create("http://127.0.0.1:" + port + "/starter");
            ask.Timeout = 2500; ask.Proxy = null;
            string says;
            try { using (var answer = ask.GetResponse()) using (var read = new StreamReader(answer.GetResponseStream())) says = read.ReadToEnd(); }
            catch (WebException error) { if (error.Response == null) return ""; says = ""; }
            if (says.StartsWith("Hakoon ") || says.StartsWith("YallaManga ")) return says == "Hakoon " + Version ? "same" : "old";
            // Starters from before this check have no such address, but their first page has the app's name.
            ask = (HttpWebRequest)WebRequest.Create("http://127.0.0.1:" + port + "/");
            ask.Timeout = 2500; ask.Proxy = null;
            using (var answer = ask.GetResponse()) using (var read = new StreamReader(answer.GetResponseStream())) return read.ReadToEnd().Contains("<title>YallaManga</title>") ? "old" : "";
        } catch { return ""; }
    }

    public static int Start(string folder, int port)
    {
        root = Path.GetFullPath(folder).TrimEnd(Path.DirectorySeparatorChar) + Path.DirectorySeparatorChar;
        var random = new byte[24];
        using (var maker = RandomNumberGenerator.Create()) maker.GetBytes(random);
        key = BitConverter.ToString(random).Replace("-", "").ToLowerInvariant();
        ServicePointManager.DefaultConnectionLimit = 32;
        ServicePointManager.Expect100Continue = false;
        try { ServicePointManager.SecurityProtocol = (SecurityProtocolType)3072; } catch { }
        TcpListener listener = null;
        for (int tries = 0; listener == null; tries++, port++) {
            try { listener = new TcpListener(IPAddress.Any, port); listener.Start(64); break; }
            catch (SocketException) { listener = null; if (tries > 20) throw; }
        }
        phoneAddress = "http://" + HomeAddress() + ":" + port + "/";
        var loop = new Thread(() => {
            while (true) {
                try { var client = listener.AcceptTcpClient(); var t = new Thread(() => Serve(client)); t.IsBackground = true; t.Start(); }
                catch { Thread.Sleep(50); }
            }
        });
        loop.IsBackground = true;
        loop.Start();
        return port;
    }

    static bool IsHome(IPAddress a)
    {
        if (IPAddress.IsLoopback(a)) return true;
        var b = a.GetAddressBytes();
        return b.Length == 4 && (b[0] == 10 || (b[0] == 192 && b[1] == 168) || (b[0] == 172 && b[1] >= 16 && b[1] < 32) || (b[0] == 169 && b[1] == 254) || (b[0] == 100 && b[1] >= 64 && b[1] < 128));
    }

    static void Serve(TcpClient client)
    {
        using (client) {
            try {
                if (!IsHome(((IPEndPoint)client.Client.RemoteEndPoint).Address)) return;
                client.ReceiveTimeout = 20000; client.SendTimeout = 120000;
                var stream = client.GetStream();
                var head = ReadHead(stream);
                if (head == null) return;
                var lines = head.Split(new[] { "\r\n" }, StringSplitOptions.None);
                var first = lines[0].Split(' ');
                if (first.Length < 2) return;
                var headers = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
                for (int i = 1; i < lines.Length; i++) { int c = lines[i].IndexOf(':'); if (c > 0) headers[lines[i].Substring(0, c).Trim()] = lines[i].Substring(c + 1).Trim(); }
                // Only a plain address or localhost: a website cannot point its own name at this PC and read the key.
                string host; IPAddress literal;
                if (!headers.TryGetValue("Host", out host)) return;
                host = host.Split(':')[0];
                if (host != "localhost" && !IPAddress.TryParse(host, out literal)) { Reply(stream, 403, "text/plain", Encoding.ASCII.GetBytes("Open this by its number address."), null); return; }
                string length; int size = 0;
                if (headers.TryGetValue("Content-Length", out length) && (!int.TryParse(length, out size) || size < 0 || size > 20000000)) { Reply(stream, 413, "text/plain", new byte[0], null); return; }
                var body = new byte[size];
                for (int got = 0; got < size;) { int n = stream.Read(body, got, size - got); if (n <= 0) return; got += n; }
                var target = first[1]; int q = target.IndexOf('?');
                var path = Uri.UnescapeDataString(q < 0 ? target : target.Substring(0, q));
                if (path == "/relay") Relay(stream, first[0], q < 0 ? "" : target.Substring(q + 1), headers, body);
                else if (path == "/public-relay") PublicRelay(stream, first[0], q < 0 ? "" : target.Substring(q + 1), headers, body);
                else if (path == "/starter") Reply(stream, 200, "text/plain", Encoding.ASCII.GetBytes("Hakoon " + Version), null);
                else if (first[0] == "GET" || first[0] == "HEAD") File_(stream, path, first[0] == "HEAD");
                else Reply(stream, 405, "text/plain", new byte[0], null);
            } catch { }
        }
    }

    static string ReadHead(Stream stream)
    {
        var bytes = new List<byte>(1024);
        while (bytes.Count < 65536) {
            int b = stream.ReadByte();
            if (b < 0) return null;
            bytes.Add((byte)b);
            int n = bytes.Count;
            if (n > 3 && bytes[n - 1] == 10 && bytes[n - 2] == 13 && bytes[n - 3] == 10 && bytes[n - 4] == 13) return Encoding.UTF8.GetString(bytes.ToArray(), 0, n - 4);
        }
        return null;
    }

    static void Head(Stream stream, int status, string type, long length, string extra)
    {
        var text = "HTTP/1.1 " + status + " " + (status < 400 ? "OK" : "Error") + "\r\nContent-Type: " + type + "\r\n" + (length >= 0 ? "Content-Length: " + length + "\r\n" : "") + "Cache-Control: no-cache\r\nX-Content-Type-Options: nosniff\r\nReferrer-Policy: no-referrer\r\n" + (extra ?? "") + "Connection: close\r\n\r\n";
        var b = Encoding.ASCII.GetBytes(text);
        stream.Write(b, 0, b.Length);
    }
    static void Reply(Stream stream, int status, string type, byte[] body, string extra) { Head(stream, status, type, body.Length, extra); stream.Write(body, 0, body.Length); }

    static void File_(Stream stream, string path, bool headOnly)
    {
        if (path == "/") path = "/index.html";
        var full = Path.GetFullPath(Path.Combine(root, path.TrimStart('/').Replace('/', Path.DirectorySeparatorChar)));
        string type;
        if (!full.StartsWith(root, StringComparison.OrdinalIgnoreCase) || !File.Exists(full) || !Types.TryGetValue(Path.GetExtension(full), out type)) { Reply(stream, 404, "text/plain", Encoding.ASCII.GetBytes("Not found"), null); return; }
        if (full.EndsWith(".html", StringComparison.OrdinalIgnoreCase)) {
            // No other site may put the app in a frame, since the page holds the relay's key.
            var page = File.ReadAllText(full, Encoding.UTF8).Replace("<html lang=\"en\">", "<html lang=\"en\" data-relay=\"/relay\" data-public-relay=\"/public-relay\" data-key=\"" + key + "\" data-phone=\"" + phoneAddress + "\">");
            Reply(stream, 200, type, headOnly ? new byte[0] : Encoding.UTF8.GetBytes(page), "X-Frame-Options: DENY\r\n");
            return;
        }
        using (var file = File.OpenRead(full)) { Head(stream, 200, type, file.Length, null); if (!headOnly) file.CopyTo(stream, 81920); }
    }

    // Extension traffic uses a separate relay. No user credentials, cookies,
    // proxies or private-network endpoints are available through this path.
    static bool PublicAddress(IPAddress a)
    {
        if (a.IsIPv4MappedToIPv6) a = a.MapToIPv4();
        var b = a.GetAddressBytes();
        if (b.Length == 4) {
            if (b[0] == 0 || b[0] == 10 || b[0] == 127 || b[0] >= 224 ||
                (b[0] == 100 && b[1] >= 64 && b[1] <= 127) ||
                (b[0] == 169 && b[1] == 254) || (b[0] == 172 && b[1] >= 16 && b[1] <= 31) ||
                (b[0] == 192 && (b[1] == 168 || b[1] == 0 || b[1] == 88)) ||
                (b[0] == 198 && (b[1] == 18 || b[1] == 19 || (b[1] == 51 && b[2] == 100))) ||
                (b[0] == 203 && b[1] == 0 && b[2] == 113)) return false;
            return true;
        }
        // Global unicast only; also exclude special-purpose and tunnel ranges.
        return b.Length == 16 && (b[0] & 0xe0) == 0x20 &&
            !(b[0] == 0x20 && b[1] == 0x01 && (b[2] <= 1 || (b[2] == 0x0d && b[3] == 0xb8))) &&
            !(b[0] == 0x20 && b[1] == 0x02) && !(b[0] == 0x3f && b[1] == 0xff);
    }

    static bool PublicUri(Uri uri)
    {
        if (uri == null || uri.Scheme != "https" || uri.Port != 443 || uri.UserInfo.Length != 0 ||
            uri.HostNameType != UriHostNameType.Dns || !uri.DnsSafeHost.Contains(".")) return false;
        string host = uri.DnsSafeHost.TrimEnd('.').ToLowerInvariant();
        foreach (string suffix in new[] { ".localhost", ".local", ".internal", ".lan", ".home", ".test", ".invalid" })
            if (host.EndsWith(suffix, StringComparison.Ordinal)) return false;
        // Reject any mixed public/private answers before attempting a socket.
        // The bind delegate below checks the actual remote endpoint too.
        var addresses = Dns.GetHostAddresses(host);
        if (addresses.Length == 0) return false;
        foreach (var address in addresses) if (!PublicAddress(address)) return false;
        return true;
    }

    static IPEndPoint PublicBind(ServicePoint point, IPEndPoint remote, int attempt)
    {
        if (remote == null || remote.Port != 443 || !PublicAddress(remote.Address))
            throw new WebException("Non-public extension destination.");
        return null;
    }

    static void PublicRelay(Stream stream, string method, string query, Dictionary<string, string> headers, byte[] body)
    {
        string given;
        if (!headers.TryGetValue("X-Yalla", out given) || given != key) {
            Reply(stream, 403, "text/plain", new byte[0], "X-Yalla-Problem: key\r\n"); return;
        }
        if ((method != "GET" && method != "POST") || body.Length > 100000 || (method == "GET" && body.Length != 0)) {
            Reply(stream, 405, "text/plain", new byte[0], null); return;
        }
        Uri uri = null;
        foreach (var part in query.Split('&')) if (part.StartsWith("url="))
            Uri.TryCreate(Uri.UnescapeDataString(part.Substring(4)), UriKind.Absolute, out uri);
        try {
            if (!PublicUri(uri)) { Reply(stream, 400, "text/plain", new byte[0], "X-Yalla-Problem: address\r\n"); return; }
            var origin = uri.GetLeftPart(UriPartial.Authority);
            for (int hop = 0; hop < 5; hop++) {
                if (!PublicUri(uri) || !String.Equals(origin, uri.GetLeftPart(UriPartial.Authority), StringComparison.OrdinalIgnoreCase))
                    throw new WebException("Extension redirect is outside its origin.");
                var ask = (HttpWebRequest)WebRequest.Create(uri);
                ask.Proxy = null;
                ask.UseDefaultCredentials = false;
                ask.Credentials = null;
                ask.AllowAutoRedirect = false;
                ask.KeepAlive = false;
                ask.ConnectionGroupName = "extension-" + Guid.NewGuid().ToString("N");
                ask.ServicePoint.BindIPEndPointDelegate = PublicBind;
                ask.Method = method;
                ask.Timeout = 30000;
                ask.ReadWriteTimeout = 30000;
                ask.UserAgent = "Hakoon/1.0 (personal manga reader)";
                ask.AutomaticDecompression = DecompressionMethods.GZip | DecompressionMethods.Deflate;
                string value;
                if (headers.TryGetValue("Accept", out value) && value.Length <= 500) ask.Accept = value;
                if (headers.TryGetValue("Content-Type", out value) && value.Length <= 500) ask.ContentType = value;
                if (headers.TryGetValue("X-Requested-With", out value) && value == "XMLHttpRequest") ask.Headers["X-Requested-With"] = value;
                try {
                    if (method == "POST") {
                        ask.ContentLength = body.Length;
                        if (body.Length > 0) using (var send = ask.GetRequestStream()) send.Write(body, 0, body.Length);
                    }
                    HttpWebResponse answer;
                    try { answer = (HttpWebResponse)ask.GetResponse(); }
                    catch (WebException error) { answer = error.Response as HttpWebResponse; if (answer == null) throw; }
                    using (answer) {
                        int code = (int)answer.StatusCode;
                        string next = answer.Headers["Location"];
                        if ((code == 301 || code == 302 || code == 303 || code == 307 || code == 308) && next != null) {
                            uri = new Uri(uri, next);
                            if (code == 303 || ((code == 301 || code == 302) && method == "POST")) { method = "GET"; body = new byte[0]; }
                            continue;
                        }
                        const int max = 20000000;
                        if (answer.ContentLength > max) { Reply(stream, 413, "text/plain", new byte[0], null); return; }
                        using (var from = answer.GetResponseStream()) using (var output = new MemoryStream()) {
                            var buffer = new byte[81920];
                            int count;
                            while (from != null && (count = from.Read(buffer, 0, buffer.Length)) > 0) {
                                if (output.Length + count > max) { Reply(stream, 413, "text/plain", new byte[0], null); return; }
                                output.Write(buffer, 0, count);
                            }
                            var type = (answer.ContentType ?? "").Split(';')[0].Replace("\r", "").Replace("\n", "");
                            Reply(stream, code, "application/octet-stream", output.ToArray(), "Content-Security-Policy: sandbox\r\nX-Yalla-Type: " + type + "\r\n");
                            return;
                        }
                    }
                } finally { ask.ServicePoint.CloseConnectionGroup(ask.ConnectionGroupName); }
            }
            throw new WebException("Too many redirects.");
        } catch {
            Reply(stream, 502, "text/plain", new byte[0], "X-Yalla-Problem: silent\r\n");
        }
    }

    static void Relay(Stream stream, string method, string query, Dictionary<string, string> headers, byte[] body)
    {
        string given;
        if (!headers.TryGetValue("X-Yalla", out given) || given != key) { Reply(stream, 403, "text/plain", new byte[0], "X-Yalla-Problem: key\r\n"); return; }
        Uri uri = null;
        foreach (var part in query.Split('&')) if (part.StartsWith("url=")) Uri.TryCreate(Uri.UnescapeDataString(part.Substring(4)), UriKind.Absolute, out uri);
        if (uri == null || (uri.Scheme != "http" && uri.Scheme != "https")) { Reply(stream, 400, "text/plain", new byte[0], "X-Yalla-Problem: address\r\n"); return; }
        var home = uri.Authority;
        HttpWebResponse answer = null;
        try {
            for (int hop = 0; ; hop++) {
                var ask = (HttpWebRequest)WebRequest.Create(uri);
                ask.Method = method; ask.AllowAutoRedirect = false; ask.Timeout = 110000; ask.ReadWriteTimeout = 110000;
                ask.UserAgent = "Hakoon/1.0 (personal manga reader)";
                ask.AutomaticDecompression = DecompressionMethods.GZip | DecompressionMethods.Deflate;
                string value;
                if (headers.TryGetValue("Accept", out value)) ask.Accept = value;
                if (headers.TryGetValue("Content-Type", out value)) ask.ContentType = value;
                // A sign-in goes only to the address it was meant for, not to wherever that sends us.
                if (uri.Authority == home) foreach (var name in Passed) if (headers.TryGetValue(name, out value)) ask.Headers[name] = value;
                if (method != "GET" && method != "HEAD") { ask.ContentLength = body.Length; if (body.Length > 0) using (var s = ask.GetRequestStream()) s.Write(body, 0, body.Length); }
                try { answer = (HttpWebResponse)ask.GetResponse(); }
                catch (WebException error) { answer = error.Response as HttpWebResponse; if (answer == null) throw; }
                int code = (int)answer.StatusCode;
                var next = answer.Headers["Location"];
                if (code < 301 || code > 308 || code == 304 || next == null || hop >= 5) break;
                uri = new Uri(uri, next);
                if (uri.Scheme != "http" && uri.Scheme != "https") break;
                if (code == 303 || ((code == 301 || code == 302) && method == "POST")) { method = "GET"; body = new byte[0]; }
                answer.Close();
            }
        } catch {
            Reply(stream, 502, "text/plain", new byte[0], "X-Yalla-Problem: silent\r\n");
            return;
        }
        using (answer) using (var from = answer.GetResponseStream()) {
            // Never handed on as a page: whatever a server sends is data for the app to read.
            var type = answer.ContentType ?? "";
            type = type.Length == 0 || type.IndexOfAny(new[] { '\r', '\n' }) >= 0 || type.StartsWith("text/html", StringComparison.OrdinalIgnoreCase) ? "application/octet-stream" : type;
            Head(stream, (int)answer.StatusCode, type, -1, "Content-Security-Policy: sandbox\r\nX-Yalla-Type: " + (answer.ContentType ?? "").Split(';')[0].Replace("\r", "").Replace("\n", "") + "\r\n");
            from.CopyTo(stream, 81920);
        }
    }
}
