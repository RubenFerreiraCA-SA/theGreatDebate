import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { AppComponent } from './app/app.component';

// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyC7HfZra9OngKluNDkeJq6cFv8kFRlJPbc",
  authDomain: "thegreatdebate-a5c3d.firebaseapp.com",
  projectId: "thegreatdebate-a5c3d",
  storageBucket: "thegreatdebate-a5c3d.firebasestorage.app",
  messagingSenderId: "497779589027",
  appId: "1:497779589027:web:d98ae8594ad7fbfa11e416",
  measurementId: "G-BFFDPF9YRV"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);

bootstrapApplication(AppComponent, appConfig)
  .catch((err) => console.error(err));
