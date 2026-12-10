import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  Platform,
  Image,
  TextInput,
  Modal,
  ScrollView,
  ActivityIndicator
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as ImagePicker from "expo-image-picker";

import { SESSAO_KEY } from "./LoginUsuarioScreen";
import API_URL from "../services/api";
import { uploadImagemCloudinary } from "../services/cloudinary";

export default function PerfilScreen({ navigation, route }) {
  const [usuario, setUsuario] = useState(route?.params?.usuario || {});

  const [foto, setFoto] = useState(usuario.foto || null);
  const [carregandoFoto, setCarregandoFoto] = useState(false);

  const [modalSenhaVisivel, setModalSenhaVisivel] = useState(false);
  const [senhaAtual, setSenhaAtual] = useState("");
  const [novaSenha, setNovaSenha] = useState("");
  const [confirmarSenha, setConfirmarSenha] = useState("");
  const [salvandoSenha, setSalvandoSenha] = useState(false);

  const [modalEditarVisivel, setModalEditarVisivel] = useState(false);
  const [novoNome, setNovoNome] = useState(usuario.nome || "");
  const [novaMatricula, setNovaMatricula] = useState(usuario.matricula || "");
  const [salvandoDados, setSalvandoDados] = useState(false);

  const [modalLogoutVisivel, setModalLogoutVisivel] = useState(false);
  const [aviso, setAviso] = useState(null);

  const mostrarAviso = (titulo, mensagem) => {
    setAviso({ titulo, mensagem });
  };

  useFocusEffect(
    useCallback(() => {
      async function carregarSessaoAtualizada() {
        try {
          const sessaoSalva = await AsyncStorage.getItem(SESSAO_KEY);

          if (sessaoSalva) {
            const usuarioObj = JSON.parse(sessaoSalva);

            if (usuarioObj.idUsuario === usuario.idUsuario) {
              setUsuario(usuarioObj);

              if (usuarioObj.foto) {
                setFoto(usuarioObj.foto);
              } else {
                setFoto(null);
              }
            }
          }
        } catch (error) {
          console.log("Erro ao carregar sessão:", error);
        }
      }

      carregarSessaoAtualizada();
    }, [usuario.idUsuario])
  );

  const alterarFoto = async () => {
    try {
      const resultado = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
      });

      if (!resultado.canceled && resultado.assets?.[0]) {
        setCarregandoFoto(true);

        // 1. Envia para o Cloudinary e obtém a URL permanente (https://...)
        const urlCloudinary = await uploadImagemCloudinary(resultado.assets[0]);

        // 2. Salva a URL permanente no backend (MySQL)
        const resposta = await fetch(
          `${API_URL}/auth/foto/${usuario.idUsuario}`,
          {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ foto: urlCloudinary })
          }
        );

        const json = await resposta.json();

        if (!resposta.ok) {
          throw new Error(
            json.message || "Erro ao salvar foto no servidor."
          );
        }

        // 3. Atualiza estado e sessão local com a URL do Cloudinary
        setFoto(urlCloudinary);

        const usuarioAtualizado = {
          ...usuario,
          foto: urlCloudinary
        };

        setUsuario(usuarioAtualizado);

        await AsyncStorage.setItem(
          SESSAO_KEY,
          JSON.stringify(usuarioAtualizado)
        );

        mostrarAviso("Sucesso", "Foto de perfil atualizada com sucesso!");
      }
    } catch (error) {
      console.log("Erro ao alterar foto:", error);

      mostrarAviso(
        "Erro",
        error.message || "Não foi possível enviar ou salvar a foto de perfil."
      );
    } finally {
      setCarregandoFoto(false);
    }
  };

  const salvarDadosPessoais = async () => {
    if (!novoNome.trim()) {
      mostrarAviso("Atenção", "O nome não pode ficar vazio.");
      return;
    }

    try {
      setSalvandoDados(true);

      const resposta = await fetch(
        `${API_URL}/auth/${usuario.idUsuario}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            nome: novoNome.trim(),
            matricula: novaMatricula.trim()
          })
        }
      );

      const json = await resposta.json();

      if (!resposta.ok) {
        throw new Error(json.message || "Erro ao atualizar dados.");
      }

      const usuarioAtualizado = {
        ...usuario,
        nome: novoNome.trim(),
        matricula: novaMatricula.trim()
      };

      setUsuario(usuarioAtualizado);

      await AsyncStorage.setItem(
        SESSAO_KEY,
        JSON.stringify(usuarioAtualizado)
      );

      mostrarAviso(
        "Sucesso",
        "Informações atualizadas com sucesso!"
      );

      setModalEditarVisivel(false);
    } catch (error) {
      console.log("Erro ao atualizar dados:", error);

      mostrarAviso(
        "Erro",
        error.message || "Não foi possível atualizar as informações."
      );
    } finally {
      setSalvandoDados(false);
    }
  };

  const salvarNovaSenha = async () => {
    if (!senhaAtual || !novaSenha || !confirmarSenha) {
      mostrarAviso("Atenção", "Preencha todos os campos de senha.");
      return;
    }

    if (novaSenha !== confirmarSenha) {
      mostrarAviso(
        "Erro",
        "A nova senha e a confirmação não coincidem."
      );
      return;
    }

    if (novaSenha.length < 6) {
      mostrarAviso(
        "Erro",
        "A nova senha deve ter pelo menos 6 caracteres."
      );
      return;
    }

    try {
      setSalvandoSenha(true);

      const resposta = await fetch(
        `${API_URL}/auth/senha/${usuario.idUsuario}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ senhaAtual, novaSenha })
        }
      );

      const json = await resposta.json();

      if (!resposta.ok) {
        throw new Error(json.message || "Senha atual incorreta.");
      }

      setModalSenhaVisivel(false);

      setSenhaAtual("");
      setNovaSenha("");
      setConfirmarSenha("");

      mostrarAviso("Sucesso", "Senha alterada com sucesso!");
    } catch (error) {
      console.log("Erro ao alterar senha:", error);

      mostrarAviso(
        "Erro",
        error.message || "Senha atual incorreta ou erro no servidor."
      );
    } finally {
      setSalvandoSenha(false);
    }
  };

  const sair = () => {
    setModalLogoutVisivel(true);
  };

  const confirmarSaida = async () => {
    try {
      await AsyncStorage.removeItem(SESSAO_KEY);

      setModalLogoutVisivel(false);

      navigation.reset({
        index: 0,
        routes: [{ name: "LoginUsuario" }]
      });
    } catch (error) {
      console.log("Erro ao fazer logout:", error);

      setModalLogoutVisivel(false);

      mostrarAviso(
        "Erro",
        "Não foi possível encerrar a sessão."
      );
    }
  };

  return (
    <SafeAreaView
      style={styles.safeArea}
      edges={["top", "left", "right"]}
    >
      <View style={styles.header}>
        <Pressable
          onPress={() => navigation.goBack()}
          style={styles.voltar}
        >
          <Image
            source={require("../assets/seta.png")}
            style={styles.backIcon}
          />
        </Pressable>

        <Text style={styles.tituloHeader}>Meu Perfil</Text>

        <View style={styles.espaco} />
      </View>

      <ScrollView
        contentContainerStyle={styles.conteudo}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.fotoContainer}>
          <Pressable
            onPress={alterarFoto}
            style={styles.avatarWrapper}
            disabled={carregandoFoto}
          >
            {carregandoFoto ? (
              <View
                style={[
                  styles.avatarPlaceholder,
                  { opacity: 0.8 }
                ]}
              >
                <ActivityIndicator color="#FFF" size="small" />
              </View>
            ) : foto ? (
              <Image
                source={{ uri: foto }}
                style={styles.avatar}
                onError={() => setFoto(null)}
              />
            ) : (
              <View style={styles.avatarPlaceholder}>
                <Text style={styles.avatarPlaceholderText}>
                  {usuario.nome
                    ? usuario.nome.charAt(0).toUpperCase()
                    : "U"}
                </Text>
              </View>
            )}

            <View style={styles.badgeCamera}>
              <Text style={styles.badgeCameraText}>📷</Text>
            </View>
          </Pressable>

          <Text style={styles.alterarFotoTexto}>
            Toque para alterar a foto
          </Text>
        </View>

        <View style={styles.infoCard}>
          <View style={styles.infoLinha}>
            <Text style={styles.infoRotulo}>Nome</Text>
            <Text style={styles.infoValor}>
              {usuario.nome || "Não informado"}
            </Text>
          </View>

          <View style={styles.divisor} />

          <View style={styles.infoLinha}>
            <Text style={styles.infoRotulo}>E-mail</Text>
            <Text style={styles.infoValor}>
              {usuario.email || "Não informado"}
            </Text>
          </View>

          <View style={styles.divisor} />

          <View style={styles.infoLinha}>
            <Text style={styles.infoRotulo}>Matrícula</Text>
            <Text style={styles.infoValor}>
              {usuario.matricula || "Não informada"}
            </Text>
          </View>

          <View style={styles.divisor} />

          <View style={styles.infoLinha}>
            <Text style={styles.infoRotulo}>Tipo de Acesso</Text>
            <Text
              style={[
                styles.infoValor,
                {
                  textTransform: "capitalize",
                  color: "#007A33"
                }
              ]}
            >
              {usuario.tipoUsuario || "Usuário"}
            </Text>
          </View>
        </View>

        <Pressable
          style={styles.btnEditarPerfil}
          onPress={() => {
            setNovoNome(usuario.nome || "");
            setNovaMatricula(usuario.matricula || "");
            setModalEditarVisivel(true);
          }}
        >
          <Text style={styles.txtEditarPerfil}>
            Editar Informações
          </Text>
        </Pressable>

        <Pressable
          style={styles.btnEditarSenha}
          onPress={() => setModalSenhaVisivel(true)}
        >
          <Text style={styles.txtEditarSenha}>
            Alterar Senha
          </Text>
        </Pressable>

        <Pressable
          style={styles.btnLogout}
          onPress={sair}
        >
          <Text style={styles.txtLogout}>
            Fazer Logout
          </Text>
        </Pressable>
      </ScrollView>

      {/* MODAL DE EDITAR INFORMAÇÕES */}
      <Modal
        visible={modalEditarVisivel}
        transparent
        animationType="fade"
        onRequestClose={() => setModalEditarVisivel(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>
              Editar Informações
            </Text>

            <Text style={styles.inputLabel}>
              Nome Completo
            </Text>

            <TextInput
              style={styles.input}
              placeholder="Seu nome"
              placeholderTextColor="#777"
              value={novoNome}
              onChangeText={setNovoNome}
            />

            <Text style={styles.inputLabel}>
              Matrícula
            </Text>

            <TextInput
              style={styles.input}
              placeholder="Sua matrícula"
              placeholderTextColor="#777"
              value={novaMatricula}
              onChangeText={setNovaMatricula}
            />

            <Pressable
              style={[
                styles.saveBtn,
                salvandoDados && { opacity: 0.7 }
              ]}
              onPress={salvarDadosPessoais}
              disabled={salvandoDados}
            >
              {salvandoDados ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <Text style={styles.saveText}>
                  Salvar Alterações
                </Text>
              )}
            </Pressable>

            <Pressable
              onPress={() => setModalEditarVisivel(false)}
              style={styles.cancelButtonTouch}
            >
              <Text style={styles.cancelModal}>
                Cancelar
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* MODAL DE ALTERAR SENHA */}
      <Modal
        visible={modalSenhaVisivel}
        transparent
        animationType="fade"
        onRequestClose={() => setModalSenhaVisivel(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>
              Alterar Senha
            </Text>

            <TextInput
              style={styles.input}
              placeholder="Senha atual"
              placeholderTextColor="#777"
              secureTextEntry
              value={senhaAtual}
              onChangeText={setSenhaAtual}
            />

            <TextInput
              style={styles.input}
              placeholder="Nova senha (mín. 6 caracteres)"
              placeholderTextColor="#777"
              secureTextEntry
              value={novaSenha}
              onChangeText={setNovaSenha}
            />

            <TextInput
              style={styles.input}
              placeholder="Confirmar nova senha"
              placeholderTextColor="#777"
              secureTextEntry
              value={confirmarSenha}
              onChangeText={setConfirmarSenha}
            />

            <Pressable
              style={[
                styles.saveBtn,
                salvandoSenha && { opacity: 0.7 }
              ]}
              onPress={salvarNovaSenha}
              disabled={salvandoSenha}
            >
              {salvandoSenha ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <Text style={styles.saveText}>
                  Salvar Nova Senha
                </Text>
              )}
            </Pressable>

            <Pressable
              onPress={() => setModalSenhaVisivel(false)}
              style={styles.cancelButtonTouch}
            >
              <Text style={styles.cancelModal}>
                Cancelar
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* CONFIRMAÇÃO DE LOGOUT */}
      <Modal
        visible={modalLogoutVisivel}
        transparent
        animationType="fade"
        onRequestClose={() => setModalLogoutVisivel(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>
              Fazer Logout
            </Text>

            <Text style={styles.confirmacaoTexto}>
              Deseja realmente sair da sua conta?
            </Text>

            <Pressable
              style={styles.logoutConfirmBtn}
              onPress={confirmarSaida}
            >
              <Text style={styles.saveText}>
                Sair da conta
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setModalLogoutVisivel(false)}
              style={styles.cancelButtonTouch}
            >
              <Text style={styles.cancelModal}>
                Cancelar
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* MODAL DE AVISOS */}
      <Modal
        visible={!!aviso}
        transparent
        animationType="fade"
        onRequestClose={() => setAviso(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>
              {aviso?.titulo}
            </Text>

            <Text style={styles.confirmacaoTexto}>
              {aviso?.mensagem}
            </Text>

            <Pressable
              style={styles.saveBtn}
              onPress={() => setAviso(null)}
            >
              <Text style={styles.saveText}>
                Entendi
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#FFFFFF"
  },

  header: {
    height: 60,
    backgroundColor: "#FFF",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 15,
    elevation: 3,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 2,
  },

  voltar: {
    width: 38,
    height: 38,
    justifyContent: "center",
    alignItems: "center",
    zIndex: 2,
  },

  backIcon: {
    width: 28,
    height: 28,
    resizeMode: "contain"
  },

  tituloHeader: {
    fontSize: 22,
    fontWeight: "900",
    letterSpacing: 1,
    color: "#007A33",
    textAlign: "center"
  },

  espaco: {
    width: 38,
  },

  conteudo: {
    flexGrow: 1,
    width: "100%",
    maxWidth: 620,
    alignSelf: "center",
    backgroundColor: "#CCFCE4",
    padding: Platform.OS === "web" ? 16 : 20,
    alignItems: "center"
  },

  fotoContainer: {
    alignItems: "center",
    marginBottom: 25,
    marginTop: 10
  },

  avatarWrapper: {
    position: "relative",
    width: 110,
    height: 110,
    borderRadius: 55,
    elevation: 4,
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
  },

  avatar: {
    width: 110,
    height: 110,
    borderRadius: 55,
    borderWidth: 3,
    borderColor: "#FFF"
  },

  avatarPlaceholder: {
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: "#007A33",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 3,
    borderColor: "#FFF"
  },

  avatarPlaceholderText: {
    fontSize: 45,
    fontWeight: "bold",
    color: "#FFF"
  },

  badgeCamera: {
    position: "absolute",
    bottom: 0,
    right: 0,
    backgroundColor: "#FFF",
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#DDD",
    elevation: 2
  },

  badgeCameraText: {
    fontSize: 14
  },

  alterarFotoTexto: {
    marginTop: 8,
    fontSize: 13,
    color: "#007A33",
    fontWeight: "600"
  },

  infoCard: {
    width: "100%",
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 18,
    marginBottom: 15,
    elevation: 2,
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 3,
  },

  infoLinha: {
    paddingVertical: 10
  },

  infoRotulo: {
    fontSize: 12,
    color: "#777",
    marginBottom: 3,
    fontWeight: "600",
    textTransform: "uppercase"
  },

  infoValor: {
    fontSize: 16,
    color: "#333",
    fontWeight: "bold"
  },

  divisor: {
    height: 1,
    backgroundColor: "#EFEFEF"
  },

  btnEditarPerfil: {
    width: "100%",
    backgroundColor: "#007A33",
    padding: 15,
    borderRadius: 12,
    alignItems: "center",
    marginBottom: 10,
    elevation: 2
  },

  txtEditarPerfil: {
    color: "#FFF",
    fontWeight: "bold",
    fontSize: 16
  },

  btnEditarSenha: {
    width: "100%",
    backgroundColor: "#FFF",
    borderWidth: 1.5,
    borderColor: "#007A33",
    padding: 15,
    borderRadius: 12,
    alignItems: "center",
    marginBottom: 10
  },

  txtEditarSenha: {
    color: "#007A33",
    fontWeight: "bold",
    fontSize: 16
  },

  btnLogout: {
    width: "100%",
    backgroundColor: "#E53935",
    padding: 15,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 10
  },

  txtLogout: {
    color: "#FFF",
    fontWeight: "bold",
    fontSize: 16
  },

  confirmacaoTexto: {
    fontSize: 16,
    lineHeight: 23,
    color: "#444",
    textAlign: "center",
    marginBottom: 14
  },

  logoutConfirmBtn: {
    backgroundColor: "#E53935",
    padding: 13,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 5,
    minHeight: 48,
    justifyContent: "center"
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    padding: 20
  },

  modalBox: {
    backgroundColor: "#FFF",
    padding: 22,
    borderRadius: 16,
    elevation: 5
  },

  modalTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#007A33",
    marginBottom: 15,
    textAlign: "center"
  },

  inputLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: "#444",
    marginBottom: 5,
    marginLeft: 2
  },

  input: {
    borderWidth: 1,
    borderColor: "#B8D9C4",
    padding: 12,
    borderRadius: 10,
    marginBottom: 12,
    backgroundColor: "#FAFFFC",
    color: "#333"
  },

  saveBtn: {
    backgroundColor: "#007A33",
    padding: 13,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 5,
    minHeight: 48,
    justifyContent: "center"
  },

  saveText: {
    color: "#FFF",
    fontWeight: "bold",
    fontSize: 16
  },

  cancelButtonTouch: {
    padding: 10,
    alignItems: "center"
  },

  cancelModal: {
    marginTop: 5,
    color: "#E53935",
    fontWeight: "bold",
    fontSize: 15
  }
});