const express = require("express");
const http = require("http");
const { WebSocketServer, WebSocket } = require("ws");
const protobuf = require("protobufjs");
const cookieParser = require("cookie-parser");
const path = require("path");

const app = express();
app.use(cookieParser());
app.use(express.static(__dirname));

const server = http.createServer(app);
const wss = new WebSocketServer({ noServer: true });

let CryptoPrice;
protobuf.load("message.proto", (err, root) => {
  if (err) throw err;
  CryptoPrice = root.lookupType("CryptoPrice");
});

const binanceWs = new WebSocket(
  "wss://stream.binance.com:9443/ws/btcusdt@trade/ethusdt@trade/solusdt@trade"
);

binanceWs.on("message", (data) => {
  const trade = JSON.parse(data);
  const payload = { symbol: trade.s, price: trade.p };

  const buffer = CryptoPrice.encode(CryptoPrice.create(payload)).finish();

  wss.clients.forEach((client) => {
    if (
      client.readyState === WebSocket.OPEN &&
      client.subscriptions?.includes(trade.s.toLowerCase())
    ) {
      client.send(buffer);
    }
  });
});

server.on("upgrade", (request, socket, head) => {
  const hasSession = request.headers.cookie?.includes("session_id");

  if (!hasSession) {
    socket.write("HTTP/1.1 401 Unauthorized\r\n\r\n");
    socket.destroy();
    return;
  }

  wss.handleUpgrade(request, socket, head, (ws) => {
    wss.emit("connection", ws, request);
  });
});

wss.on("connection", (ws) => {
  ws.subscriptions = [];
  console.log("Нове WebSocket підключення встановлено");

  ws.on("message", (msg) => {
    try {
      const data = JSON.parse(msg);
      if (data.type === "subscribe") {
        if (!ws.subscriptions.includes(data.symbol)) {
          ws.subscriptions.push(data.symbol);
        }
      }
    } catch (e) {
      console.error("Помилка повідомлення:", e);
    }
  });
});

app.get("/", (req, res) => res.sendFile(path.join(__dirname, "index.html")));

app.get("/login", (req, res) => {
  res.cookie("session_id", "valid_token_123");
  res.redirect("/");
});

server.listen(3000, () =>
  console.log("Сервер запущено на http://localhost:3000")
);
