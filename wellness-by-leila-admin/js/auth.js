import { auth } from "./firebase.js";
import { signInWithEmailAndPassword, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

const loginForm = document.getElementById("loginForm");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const togglePasswordBtn = document.getElementById("togglePassword");
const errorMessage = document.getElementById("errorMessage");
const loginBtn = document.getElementById("loginBtn");
const btnText = document.getElementById("btnText");
const btnSpinner = document.getElementById("btnSpinner");

// Redirect to dashboard if already logged in
onAuthStateChanged(auth, (user) => {
    if (user) {
        window.location.href = "dashboard.html";
    }
});

// Toggle password visibility
togglePasswordBtn.addEventListener("click", () => {
    const isPassword = passwordInput.type === "password";
    passwordInput.type = isPassword ? "text" : "password";
    togglePasswordBtn.textContent = isPassword ? "Masquer" : "Voir";
});

// Helper to show error message
function showError(message) {
    errorMessage.textContent = message;
    errorMessage.classList.remove("hidden");
}

// Helper to toggle loading state
function setLoading(isLoading) {
    loginBtn.disabled = isLoading;
    btnText.textContent = isLoading ? "Connexion..." : "Se connecter";
    btnSpinner.classList.toggle("hidden", !isLoading);
}

// Handle Login Submit
loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    errorMessage.classList.add("hidden");

    const email = emailInput.value.trim();
    const password = passwordInput.value;

    setLoading(true);

    try {
        await signInWithEmailAndPassword(auth, email, password);
        window.location.href = "dashboard.html";
    } catch (error) {
        setLoading(false);
        if (error.code === "auth/invalid-credential" || error.code === "auth/wrong-password" || error.code === "auth/user-not-found") {
            showError("Email ou mot de passe incorrect.");
        } else if (error.code === "auth/too-many-requests") {
            showError("Trop de tentatives. Veuillez réessayer plus tard.");
        } else {
            showError("Erreur de connexion. Vérifiez votre configuration Firebase.");
        }
    }
});
