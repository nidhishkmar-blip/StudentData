import { initializeApp } from "https://www.gstatic.com/firebasejs/11.4.0/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from "https://www.gstatic.com/firebasejs/11.4.0/firebase-auth.js";
import {
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  setDoc,
} from "https://www.gstatic.com/firebasejs/11.4.0/firebase-firestore.js";

const OperationType = Object.freeze({
  CREATE: "create",
  UPDATE: "update",
  DELETE: "delete",
  LIST: "list",
  GET: "get",
  WRITE: "write",
});

const authSlotEl = document.getElementById("topbarAuthSlot");
const homeSnapshotMetaEl = document.getElementById("homeSnapshotMeta");
const footerStorageNoteEl = document.getElementById("footerStorageNote");

let app = null;
let auth = null;
let db = null;
let googleProvider = null;
let currentUser = null;
let authReady = false;
let syncTimer = null;
let lastSyncedSignature = "";
let menuOpen = false;
let syncBusy = false;
let authErrorText = "";

function handleFirestoreError(error, operationType, path) {
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth?.currentUser?.uid,
      email: auth?.currentUser?.email,
      emailVerified: auth?.currentUser?.emailVerified,
      isAnonymous: auth?.currentUser?.isAnonymous,
      tenantId: auth?.currentUser?.tenantId,
      providerInfo:
        auth?.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  if (!db) return;
  try {
    await getDocFromServer(doc(db, "test", "connection"));
  } catch (error) {
    if (error instanceof Error && error.message.includes("the client is offline")) {
      console.error("Please check your Firebase configuration.");
    }
  }
}

function safeHttpsPhotoUrl(rawUrl) {
  const url = String(rawUrl || "").trim();
  if (url.length > 0 && url.length <= 500 && url.startsWith("https://")) {
    return url;
  }
  return "";
}

function getInitials(user) {
  const source = (user?.displayName || user?.email || "U").trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

function getShortName(user) {
  const name = (user?.displayName || "").trim();
  if (name) return name.split(/\s+/)[0].slice(0, 18);
  const email = (user?.email || "").trim();
  if (email.includes("@")) return email.split("@")[0].slice(0, 18);
  return "Account";
}

function sanitizeForFirestore(value) {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === "string" || typeof value === "boolean") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => {
      const cleaned = sanitizeForFirestore(item);
      return cleaned === undefined ? null : cleaned;
    });
  }
  if (typeof value === "object") {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      const cleaned = sanitizeForFirestore(v);
      if (cleaned !== undefined) out[k] = cleaned;
    }
    return out;
  }
  return null;
}

function buildWorkspacePayload(uid) {
  const raw = typeof window.unitrackGetLocalWorkspace === "function"
    ? window.unitrackGetLocalWorkspace()
    : {
        subjects: [],
        calendar: {},
        cgpa: {},
        planner: null,
        timetable: { slots: [], marks: {} },
        outletPrefs: { favorites: [], details: {}, customOutlets: [] },
      };

  const subjects = Array.isArray(raw.subjects) ? raw.subjects.slice(0, 60) : [];
  const calendar = raw.calendar && typeof raw.calendar === "object" ? raw.calendar : {};
  const cgpa = raw.cgpa && typeof raw.cgpa === "object" ? raw.cgpa : {};
  const planner = raw.planner && typeof raw.planner === "object" ? raw.planner : null;
  const timetable = raw.timetable && typeof raw.timetable === "object"
    ? {
        slots: Array.isArray(raw.timetable.slots) ? raw.timetable.slots : [],
        marks: raw.timetable.marks && typeof raw.timetable.marks === "object" ? raw.timetable.marks : {},
        ...(raw.timetable.remainingDecrements && typeof raw.timetable.remainingDecrements === "object"
          ? { remainingDecrements: raw.timetable.remainingDecrements }
          : {}),
      }
    : { slots: [], marks: {} };
  const outletPrefs = raw.outletPrefs && typeof raw.outletPrefs === "object"
    ? {
        favorites: Array.isArray(raw.outletPrefs.favorites) ? raw.outletPrefs.favorites : [],
        details: raw.outletPrefs.details && typeof raw.outletPrefs.details === "object" ? raw.outletPrefs.details : {},
        customOutlets: Array.isArray(raw.outletPrefs.customOutlets) ? raw.outletPrefs.customOutlets : [],
      }
    : { favorites: [], details: {}, customOutlets: [] };

  const data = sanitizeForFirestore({
    ownerId: uid,
    subjects,
    calendar,
    cgpa,
    planner,
    timetable,
    outletPrefs,
  });

  return {
    data,
    signature: JSON.stringify(data),
  };
}

function updateStorageNotes(user) {
  if (homeSnapshotMetaEl) {
    homeSnapshotMetaEl.textContent = user
      ? "Synced with your Google account"
      : "Saved locally in this browser";
  }
  if (footerStorageNoteEl) {
    footerStorageNoteEl.textContent = user
      ? "Synced privately to your Google account"
      : "Data stored locally in your browser";
  }
}

function createGoogleIcon() {
  const svgNS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("width", "16");
  svg.setAttribute("height", "16");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");

  const paths = [
    ["#EA4335", "M12 10.2v3.9h5.4c-.2 1.3-1.5 3.9-5.4 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12S6.8 21.5 12 21.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12Z"],
  ];
  for (const [fill, d] of paths) {
    const p = document.createElementNS(svgNS, "path");
    p.setAttribute("fill", fill);
    p.setAttribute("d", d);
    svg.appendChild(p);
  }
  return svg;
}

function renderAuthUI() {
  if (!authSlotEl) return;
  authSlotEl.innerHTML = "";
  updateStorageNotes(currentUser);

  if (!authReady) {
    const loadingBtn = document.createElement("button");
    loadingBtn.type = "button";
    loadingBtn.className = "btn-secondary btn-compact auth-signin-btn";
    loadingBtn.disabled = true;
    loadingBtn.textContent = "Sign In";
    authSlotEl.appendChild(loadingBtn);
    return;
  }

  if (!currentUser) {
    const wrap = document.createElement("div");
    wrap.className = "auth-signedout-wrap";

    const btn = document.createElement("button");
    btn.type = "button";
    btn.id = "authSignInBtn";
    btn.className = "btn-primary btn-compact auth-signin-btn";
    btn.textContent = "Sign In";
    btn.addEventListener("click", handleSignIn);
    wrap.appendChild(btn);

    if (authErrorText) {
      const err = document.createElement("span");
      err.className = "auth-inline-error";
      err.setAttribute("role", "alert");
      err.textContent = authErrorText;
      wrap.appendChild(err);
    }

    authSlotEl.appendChild(wrap);
    return;
  }

  const menuWrap = document.createElement("div");
  menuWrap.className = "auth-account";

  const trigger = document.createElement("button");
  trigger.type = "button";
  trigger.className = "auth-account-btn";
  trigger.setAttribute("aria-expanded", String(menuOpen));
  trigger.setAttribute("aria-haspopup", "menu");
  trigger.addEventListener("click", (e) => {
    e.stopPropagation();
    menuOpen = !menuOpen;
    renderAuthUI();
  });

  const photo = safeHttpsPhotoUrl(currentUser.photoURL);
  if (photo) {
    const img = document.createElement("img");
    img.src = photo;
    img.alt = "";
    img.className = "auth-avatar";
    img.referrerPolicy = "no-referrer";
    img.addEventListener("error", () => {
      const fallback = document.createElement("span");
      fallback.className = "auth-avatar-fallback";
      fallback.textContent = getInitials(currentUser);
      img.replaceWith(fallback);
    });
    trigger.appendChild(img);
  } else {
    const avatar = document.createElement("span");
    avatar.className = "auth-avatar-fallback";
    avatar.textContent = getInitials(currentUser);
    trigger.appendChild(avatar);
  }

  const nameSpan = document.createElement("span");
  nameSpan.className = "auth-account-name";
  nameSpan.textContent = getShortName(currentUser);
  trigger.appendChild(nameSpan);

  menuWrap.appendChild(trigger);

  if (menuOpen) {
    const dropdown = document.createElement("div");
    dropdown.className = "auth-dropdown";
    dropdown.setAttribute("role", "menu");
    dropdown.addEventListener("click", (e) => e.stopPropagation());

    const header = document.createElement("div");
    header.className = "auth-dropdown-head";

    const fullName = document.createElement("strong");
    fullName.textContent = (currentUser.displayName || "Student Account").slice(0, 100);
    header.appendChild(fullName);

    const emailEl = document.createElement("span");
    emailEl.textContent = (currentUser.email || "").slice(0, 254);
    header.appendChild(emailEl);

    dropdown.appendChild(header);

    if (authErrorText) {
      const err = document.createElement("p");
      err.className = "auth-dropdown-error";
      err.textContent = authErrorText;
      dropdown.appendChild(err);
    }

    const syncBtn = document.createElement("button");
    syncBtn.type = "button";
    syncBtn.className = "auth-dropdown-item";
    syncBtn.setAttribute("role", "menuitem");
    syncBtn.disabled = syncBusy;
    syncBtn.textContent = syncBusy ? "Syncing…" : "Sync Now";
    syncBtn.addEventListener("click", async () => {
      await pushWorkspaceToCloud(true);
      menuOpen = false;
      renderAuthUI();
    });
    dropdown.appendChild(syncBtn);

    const signOutBtn = document.createElement("button");
    signOutBtn.type = "button";
    signOutBtn.className = "auth-dropdown-item auth-dropdown-danger";
    signOutBtn.setAttribute("role", "menuitem");
    signOutBtn.textContent = "Sign Out";
    signOutBtn.addEventListener("click", handleSignOut);
    dropdown.appendChild(signOutBtn);

    menuWrap.appendChild(dropdown);
  }

  authSlotEl.appendChild(menuWrap);
}

async function upsertUserProfile(user) {
  if (!db || !user || !user.emailVerified) return;
  const path = `users/${user.uid}/private/profile`;
  const profileRef = doc(db, "users", user.uid, "private", "profile");

  let existingCreatedAt = null;
  try {
    const snap = await getDoc(profileRef);
    if (snap.exists()) {
      existingCreatedAt = snap.data().createdAt || null;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  const displayName = String(user.displayName || "Student").trim().slice(0, 100);
  const email = String(user.email || "").trim().slice(0, 254);
  const photoURL = safeHttpsPhotoUrl(user.photoURL);

  try {
    if (existingCreatedAt) {
      await setDoc(
        profileRef,
        {
          uid: user.uid,
          displayName,
          email,
          photoURL,
          createdAt: existingCreatedAt,
          updatedAt: serverTimestamp(),
        },
        { merge: false }
      );
    } else {
      await setDoc(profileRef, {
        uid: user.uid,
        displayName,
        email,
        photoURL,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, existingCreatedAt ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

async function loadOrSeedWorkspace(user) {
  if (!db || !user || !user.emailVerified) return;
  const path = `users/${user.uid}/workspace/state`;
  const wsRef = doc(db, "users", user.uid, "workspace", "state");

  let snap;
  try {
    snap = await getDoc(wsRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (snap && snap.exists()) {
    const cloudData = snap.data();
    const normalized = {
      ownerId: user.uid,
      subjects: Array.isArray(cloudData.subjects) ? cloudData.subjects : [],
      calendar: cloudData.calendar && typeof cloudData.calendar === "object" ? cloudData.calendar : null,
      cgpa: cloudData.cgpa && typeof cloudData.cgpa === "object" ? cloudData.cgpa : null,
      planner: cloudData.planner && typeof cloudData.planner === "object" ? cloudData.planner : null,
      timetable: cloudData.timetable && typeof cloudData.timetable === "object" ? cloudData.timetable : null,
      outletPrefs: cloudData.outletPrefs && typeof cloudData.outletPrefs === "object" ? cloudData.outletPrefs : null,
    };
    if (typeof window.unitrackApplyCloudWorkspace === "function") {
      window.unitrackApplyCloudWorkspace(normalized);
    }
    lastSyncedSignature = buildWorkspacePayload(user.uid).signature;
  } else {
    await pushWorkspaceToCloud(true);
  }
}

async function pushWorkspaceToCloud(force = false) {
  if (!db || !currentUser || !currentUser.emailVerified) return;
  const { data, signature } = buildWorkspacePayload(currentUser.uid);
  if (!force && signature === lastSyncedSignature) return;

  syncBusy = true;
  if (menuOpen) renderAuthUI();
  const path = `users/${currentUser.uid}/workspace/state`;
  const wsRef = doc(db, "users", currentUser.uid, "workspace", "state");

  try {
    await setDoc(wsRef, {
      ...data,
      updatedAt: serverTimestamp(),
    });
    lastSyncedSignature = signature;
    authErrorText = "";
  } catch (error) {
    authErrorText = "Sync failed. Please try again.";
    handleFirestoreError(error, OperationType.WRITE, path);
  } finally {
    syncBusy = false;
    renderAuthUI();
  }
}

function scheduleCloudSync() {
  if (!authReady || !currentUser || !currentUser.emailVerified) return;
  if (syncTimer) clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    pushWorkspaceToCloud(false).catch(() => {});
  }, 2000);
}

async function handleSignIn() {
  if (!auth || !googleProvider) return;
  authErrorText = "";
  const signInBtn = document.getElementById("authSignInBtn");
  if (signInBtn) {
    signInBtn.disabled = true;
    signInBtn.textContent = "Signing in…";
  }
  try {
    await signInWithPopup(auth, googleProvider);
  } catch (error) {
    const code = error && typeof error === "object" ? error.code : "";
    if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") {
      authErrorText = "";
    } else if (code === "auth/popup-blocked") {
      authErrorText = "Allow pop-ups to sign in";
    } else {
      authErrorText = "Sign-in failed. Try again";
      console.error("Google Sign-In error:", error);
    }
    renderAuthUI();
  }
}

async function handleSignOut() {
  if (!auth) return;
  menuOpen = false;
  authErrorText = "";
  if (syncTimer) {
    clearTimeout(syncTimer);
    syncTimer = null;
  }
  try {
    await signOut(auth);
  } catch (error) {
    console.error("Sign-out error:", error);
    authErrorText = "Sign-out failed";
    renderAuthUI();
  }
}

document.addEventListener("click", () => {
  if (menuOpen) {
    menuOpen = false;
    renderAuthUI();
  }
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && menuOpen) {
    menuOpen = false;
    renderAuthUI();
  }
});

window.addEventListener("unitrack:data-changed", () => {
  scheduleCloudSync();
});

async function bootstrapFirebase() {
  renderAuthUI();
  try {
    const res = await fetch("/firebase-applet-config.json", { cache: "no-store" });
    if (!res.ok) {
      throw new Error(`Config fetch failed (${res.status})`);
    }
    const firebaseConfig = await res.json();
    app = initializeApp(firebaseConfig);
    db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
    auth = getAuth(app);
    googleProvider = new GoogleAuthProvider();
    googleProvider.setCustomParameters({ prompt: "select_account" });

    testConnection();

    onAuthStateChanged(auth, async (user) => {
      currentUser = user || null;
      authReady = true;
      authErrorText = "";
      menuOpen = false;
      renderAuthUI();

      if (user) {
        try {
          await upsertUserProfile(user);
          await loadOrSeedWorkspace(user);
        } catch {
          authErrorText = "Account sync paused";
          renderAuthUI();
        }
      } else {
        lastSyncedSignature = "";
      }
    });
  } catch (error) {
    console.error("Firebase initialization failed:", error);
    authReady = true;
    authErrorText = "Sign-in unavailable";
    renderAuthUI();
  }
}

// Unused helper reference kept clean; suppress icon flicker on initial paint
void createGoogleIcon;

bootstrapFirebase();
