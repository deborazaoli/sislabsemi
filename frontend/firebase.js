import { initializeApp, getApps, getApp } from "firebase/app";
import {
  initializeAuth,
  getReactNativePersistence
} from "firebase/auth";
import AsyncStorage from "@react-native-async-storage/async-storage";

const firebaseConfig = {
  apiKey: "AIzaSyALQPPC4bwkdBbBXVRE5w9Iz_xiWLPNU1Y",
  authDomain: "sislab-6c27d.firebaseapp.com",
  projectId: "sislab-6c27d",
  storageBucket: "sislab-6c27d.firebasestorage.app",
  messagingSenderId: "387735121009",
  appId: "1:387735121009:web:384486d12206333f787fd0",
  measurementId: "G-XDG2MNX3NR"
};

const app =
  getApps().length === 0
    ? initializeApp(firebaseConfig)
    : getApp();

export const auth = initializeAuth(app, {
  persistence: getReactNativePersistence(AsyncStorage)
});