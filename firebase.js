import { firebaseConfig } from "./firebaseConfig.js";
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";

let app = null;
export let auth = null;
export let db = null;

export function initFirebase(){
  if (!firebaseConfig || !firebaseConfig.projectId){
    console.warn("Firebase not configured. Paste config into js/firebaseConfig.js");
    return;
  }
  app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);
}
