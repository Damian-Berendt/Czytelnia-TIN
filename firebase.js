import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";



const firebaseConfig = {
  apiKey: "AIzaSyDbEuqcr_q6asUBokfnZlOTROp_y7USAyQ",
  authDomain: "czytelnia-tin.firebaseapp.com",
  projectId: "czytelnia-tin",
  storageBucket: "czytelnia-tin.firebasestorage.app",
  messagingSenderId: "1002205414448",
  appId: "1:1002205414448:web:18da5badbbf4c2a44219f5"
};


const app = initializeApp(firebaseConfig);

export const db = getFirestore(app);
