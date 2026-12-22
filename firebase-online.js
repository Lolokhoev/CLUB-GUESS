// Firebase Realtime Database room lobby for CLUB GUESS.
// This module is inactive until firebase-config.js contains a real Web App config.
const dispatch = (name, detail) => window.dispatchEvent(new CustomEvent(name, { detail }));
const config = window.CLUB_GUESS_FIREBASE_CONFIG || {};
const required = ["apiKey", "authDomain", "databaseURL", "projectId", "appId"];
const missing = required.filter(key => !String(config[key] || "").trim());

if (missing.length) {
  dispatch("club-guess-online-ready", {
    configured: false,
    message: "Подключение онлайн-комнат ещё не настроено. Нужен Firebase Web App config."
  });
} else {
  try {
    const [appSdk, authSdk, dbSdk] = await Promise.all([
      import("https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js"),
      import("https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js"),
      import("https://www.gstatic.com/firebasejs/13.5.1/firebase-database.js")
    ]);
    const app = appSdk.initializeApp(config, "club-guess-online");
    const auth = authSdk.getAuth(app);
    const db = dbSdk.getDatabase(app, config.databaseURL);

    async function requireUser() {
      if (auth.currentUser) return auth.currentUser;
      const credential = await authSdk.signInAnonymously(auth);
      return credential.user;
    }

    function generateRoomCode() {
      const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
      const bytes = new Uint8Array(8);
      crypto.getRandomValues(bytes);
      return Array.from(bytes, byte => alphabet[byte % alphabet.length]).join("");
    }

    function normalizeNickname(value) {
      const nickname = String(value || "Игрок").trim().replace(/\s+/g, " ").slice(0, 18);
      return nickname.length >= 2 ? nickname : "Игрок";
    }

    function countPlayers(players) {
      return players ? Object.keys(players).length : 0;
    }

    async function createRoom({ nickname, maxPlayers = 4 }) {
      const user = await requireUser();
      const allowedSizes = [2, 4, 8];
      const size = allowedSizes.includes(Number(maxPlayers)) ? Number(maxPlayers) : 4;
      for (let attempt = 0; attempt < 8; attempt++) {
        const code = generateRoomCode();
        const roomRef = dbSdk.ref(db, "rooms/" + code);
        const snapshot = await dbSdk.get(roomRef);
        if (snapshot.exists()) continue;
        const player = {
          uid: user.uid,
          nickname: normalizeNickname(nickname),
          score: 0,
          team: "A",
          online: true,
          joinedAt: dbSdk.serverTimestamp()
        };
        await dbSdk.set(roomRef, {
          code,
          hostUid: user.uid,
          status: "lobby",
          maxPlayers: size,
          createdAt: dbSdk.serverTimestamp(),
          expiresAt: Date.now() + 2 * 60 * 60 * 1000,
          players: { [user.uid]: player }
        });
        await dbSdk.onDisconnect(dbSdk.ref(db, "rooms/" + code + "/players/" + user.uid)).remove();
        return { code, uid: user.uid, hostUid: user.uid };
      }
      throw new Error("Не удалось подобрать свободный код комнаты. Попробуй ещё раз.");
    }

    async function joinRoom({ code: rawCode, nickname }) {
      const user = await requireUser();
      const code = String(rawCode || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
      if (code.length !== 8) throw new Error("Код комнаты должен состоять из 8 символов.");
      const roomRef = dbSdk.ref(db, "rooms/" + code);
      const snapshot = await dbSdk.get(roomRef);
      if (!snapshot.exists()) throw new Error("Комната с таким кодом не найдена.");
      const room = snapshot.val();
      if (room.status !== "lobby") throw new Error("Матч в этой комнате уже начался.");
      if (Number(room.expiresAt || 0) && Date.now() > Number(room.expiresAt)) {
        throw new Error("Срок действия этой комнаты истёк. Создай новую.");
      }
      const players = room.players || {};
      if (!players[user.uid] && countPlayers(players) >= Number(room.maxPlayers || 4)) {
        throw new Error("Комната уже заполнена.");
      }
      const occupied = Object.values(players);
      const teamA = occupied.filter(player => player.team === "A").length;
      const teamB = occupied.filter(player => player.team === "B").length;
      const team = room.maxPlayers === 8 ? (teamA <= teamB ? "A" : "B") : "A";
      const playerRef = dbSdk.ref(db, "rooms/" + code + "/players/" + user.uid);
      await dbSdk.set(playerRef, {
        uid: user.uid,
        nickname: normalizeNickname(nickname),
        score: Number(players[user.uid]?.score || 0),
        team: players[user.uid]?.team || team,
        online: true,
        joinedAt: dbSdk.serverTimestamp()
      });
      await dbSdk.onDisconnect(playerRef).remove();
      return { code, uid: user.uid, hostUid: room.hostUid };
    }

    function watchRoom(code, callback, onError) {
      const roomRef = dbSdk.ref(db, "rooms/" + String(code || "").toUpperCase());
      return dbSdk.onValue(roomRef, snapshot => {
        if (!snapshot.exists()) {
          callback(null);
          return;
        }
        callback(snapshot.val());
      }, error => {
        if (onError) onError(error);
      });
    }

    async function leaveRoom({ code, uid, hostUid }) {
      const user = await requireUser();
      const normalizedCode = String(code || "").toUpperCase();
      if (!normalizedCode) return;
      if (user.uid === hostUid) {
        await dbSdk.remove(dbSdk.ref(db, "rooms/" + normalizedCode));
      } else {
        await dbSdk.remove(dbSdk.ref(db, "rooms/" + normalizedCode + "/players/" + user.uid));
      }
    }

    window.CLUB_GUESS_ONLINE = {
      enabled: true,
      createRoom,
      joinRoom,
      watchRoom,
      leaveRoom,
      getUser: requireUser
    };
    dispatch("club-guess-online-ready", {
      configured: true,
      message: "Онлайн-комнаты подключены. Можно создавать комнату и приглашать друзей."
    });
  } catch (error) {
    console.error("CLUB GUESS Firebase initialization failed:", error);
    dispatch("club-guess-online-ready", {
      configured: false,
      message: "Не удалось подключиться к Firebase. Проверь Web App config и включённую анонимную авторизацию."
    });
  }
}
