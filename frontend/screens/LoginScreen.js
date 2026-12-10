import React, { useState, useRef } from "react";
import {
  View,
  Text,
  TextInput,
  Alert,
  Pressable,
  StyleSheet,
  KeyboardAvoidingView,
  ScrollView,
  Platform,
  ActivityIndicator
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";

import { signInWithEmailAndPassword } from "firebase/auth";
import { auth } from "../firebase";

export default function LoginScreen({ navigation }) {
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [carregando, setCarregando] = useState(false);

  const senhaInputRef = useRef(null);

  const login = async () => {
    if (carregando) return;

    const emailLimpo = email.trim();

    if (!emailLimpo || !senha) {
      Alert.alert("Atenção", "Preencha o email e a senha.");
      return;
    }

    try {
      setCarregando(true);
      await signInWithEmailAndPassword(auth, emailLimpo, senha);
      navigation.replace("Admin");
    } catch (error) {
      console.log(error);

      Alert.alert(
        "Erro",
        "Email ou senha inválidos"
      );
    } finally {
      setCarregando(false);
    }
  };

  return (
    <SafeAreaView
      style={styles.safeArea}
      edges={["top", "bottom"]}
    >
      <View style={styles.containerPrincipal}>
        {/* HEADER */}
        <View style={styles.header}>
          <Pressable
            onPress={() => navigation.goBack()}
            style={styles.voltar}
          >
            <Text style={styles.seta}>‹</Text>
          </Pressable>

          <Text style={styles.logo}>
            SISLAB
          </Text>

          <View style={styles.espaco} />
        </View>

        <KeyboardAvoidingView
          style={styles.flexOne}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <ScrollView
            contentContainerStyle={styles.conteudo}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.formBox}>
              <Text style={styles.subtitulo}>
                Login
              </Text>

              <TextInput
                placeholder="Email"
                placeholderTextColor="#777"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="next"
                onSubmitEditing={() => senhaInputRef.current?.focus()}
                style={styles.input}
              />

              <TextInput
                ref={senhaInputRef}
                placeholder="Senha"
                placeholderTextColor="#777"
                value={senha}
                onChangeText={setSenha}
                secureTextEntry
                returnKeyType="done"
                onSubmitEditing={login}
                style={styles.input}
              />

              <Pressable
                style={[
                  styles.btn,
                  carregando && styles.btnDisabled
                ]}
                onPress={login}
                disabled={carregando}
              >
                {carregando ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.btnTexto}>
                    Entrar
                  </Text>
                )}
              </Pressable>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#FFFFFF"
  },

  containerPrincipal: {
    flex: 1,
    backgroundColor: "#CCFCE4"
  },

  flexOne: {
    flex: 1
  },

  header: {
    height: 65,
    backgroundColor: "#FFFFFF",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20
  },

  voltar: {
    width: 40,
    height: 40,
    justifyContent: "center",
    alignItems: "center"
  },

  seta: {
    fontSize: 42,
    color: "#007A33",
    lineHeight: 42
  },

  logo: {
    fontSize: 28,
    fontWeight: "bold",
    color: "#007A33"
  },

  espaco: {
    width: 40
  },

  conteudo: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 30,
    paddingVertical: 24
  },

  formBox: {
    width: "100%",
    maxWidth: 480,
    alignSelf: "center"
  },

  subtitulo: {
    fontSize: 28,
    fontWeight: "bold",
    color: "#000000",
    textAlign: "center",
    marginBottom: 25
  },

  input: {
    width: "100%",
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 16,
    paddingVertical: 15,
    borderRadius: 12,
    marginBottom: 15,
    fontSize: 16,
    borderWidth: 1,
    borderColor: "#E0E0E0",
    color: "#222"
  },

  btn: {
    width: "100%",
    backgroundColor: "#007A33",
    paddingVertical: 15,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 52,
    marginTop: 5
  },

  btnDisabled: {
    opacity: 0.7
  },

  btnTexto: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "bold"
  }
});