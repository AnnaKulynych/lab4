const express = require("express");
const { Issuer } = require("openid-client");
const cookieParser = require("cookie-parser");
const path = require("path");

process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";

const app = express();
app.use(cookieParser());

let client;

async function initOIDC() {
  try {
    const casdoorIssuer = await Issuer.discover(
      "http://localhost:8000/.well-known/openid-configuration"
    );
    client = new casdoorIssuer.Client({
      client_id: "lab3_client",
      client_secret: "lab3_secret",
      redirect_uris: ["http://localhost:3000/callback"],
      response_types: ["code"],
    });
    console.log("OIDC клієнт готовий");
  } catch (err) {
    console.error("Помилка ініціалізації:", err.message);
  }
}
initOIDC();

app.get("/login", (req, res) => {
  const authUrl = `http://localhost:8000/login/oauth/authorize?client_id=lab3_client&scope=openid%20profile%20email&response_type=code&redirect_uri=http%3A%2F%2Flocalhost%3A3000%2Fcallback`;
  res.redirect(authUrl);
});

app.get("/callback", async (req, res) => {
  try {
    const code = req.query.code;
    if (!code) return res.status(400).send("Код не отримано");

    console.log("Отримано код:", code);

    const tokenSet = await client.grant({
      grant_type: "authorization_code",
      code: code,
      redirect_uri: "http://localhost:3000/callback",
    });

    console.log("Токен отримано!");
    res.cookie("auth_token", tokenSet.access_token, { httpOnly: true });
    res.redirect("/");
  } catch (err) {
    console.error("Помилка:", err.message);
    res.status(500).send("Авторизація не вдалася: " + err.message);
  }
});

app.get("/user-info", async (req, res) => {
  const token = req.cookies.auth_token;
  if (!token) return res.status(401).json({ error: "Немає токена" });

  try {
    const userinfo = await client.userinfo(token);
    res.json(userinfo);
  } catch (err) {
    res.status(401).json({ error: "Токен недійсний" });
  }
});

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.listen(3000, () => console.log(`Сервер: http://localhost:3000`));
