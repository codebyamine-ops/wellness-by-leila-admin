import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
    apiKey: "AIzaSyAY8praJ8Ze_A6lO-5UIARUvELVP4JJlDU",
    authDomain: "wellness-by-leila-admin.firebaseapp.com",
    projectId: "wellness-by-leila-admin",
    storageBucket: "wellness-by-leila-admin.firebasestorage.app",
    messagingSenderId: "671698999304",
    appId: "1:671698999304:web:1771c1b171ef9d4d34d9bd",
    measurementId: "G-K7Z59BLDTM"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
