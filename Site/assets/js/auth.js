
import { 
  getAuth,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

const auth = getAuth();


export async function registerUser(email, password) {
  try {
    const cred = await createUserWithEmailAndPassword(auth, email, password);

    await sendEmailVerification(cred.user);
    return { ok: true, user: cred.user };
  } catch (err) {
    if (err.code === "auth/email-already-in-use") {
      return { ok: false, code: err.code, message: "This email has already been registered." };
    }
    return { ok: false, code: err.code, message: err.message };
  }
}

// Вход
export async function loginUser(email, password) {
  try {
    const cred = await signInWithEmailAndPassword(auth, email, password);
    return { ok: true, user: cred.user };
  } catch (err) {
    return { ok: false, code: err.code, message: err.message };
  }
}


export async function logoutUser() {
  await signOut(auth);
}

export function onAuthChange(cb) {
  return onAuthStateChanged(auth, user => cb(user));
}
