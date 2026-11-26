import React, { useState, useCallback, useMemo } from "react";

import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
  Pressable,
  Image,
  Modal,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";

import { useFocusEffect } from "@react-navigation/native";

import API_URL from "../services/api";

const MESES = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro"
];

const DIAS_SEMANA = [
  "Dom",
  "Seg",
  "Ter",
  "Qua",
  "Qui",
  "Sex",
  "Sáb"
];

// Horários gerados de hora em hora das 07:00 às 22:00 para a grade diária
const BLOCOS_HORARIOS = [
  "07:00", "08:00", "09:00", "10:00", "11:00", "12:00",
  "13:00", "14:00", "15:00", "16:00", "17:00", "18:00",
  "19:00", "20:00", "21:00", "22:00"
];

export default function CalendarioScreen({ navigation }) {

  const [reservas, setReservas] = useState([]);
  const [carregando, setCarregando] = useState(true);

  const hoje = new Date();

  const [mesAtual, setMesAtual] = useState(
    hoje.getMonth()
  );

  const [anoAtual, setAnoAtual] = useState(
    hoje.getFullYear()
  );

  const [modalVisivel, setModalVisivel] = useState(false);
  const [diaSelecionado, setDiaSelecionado] = useState(null);
  const [reservasSelecionadas, setReservasSelecionadas] = useState([]);

  async function carregarReservas() {
    try {
      setCarregando(true);

      const resposta = await fetch(
        `${API_URL}/reservas/all`
      );

      if (!resposta.ok) {
        throw new Error(
          "Não foi possível carregar as reservas."
        );
      }

      const dados = await resposta.json();
      setReservas(dados);

    } catch (erro) {
      console.log(
        "Erro ao carregar reservas:",
        erro
      );

      Alert.alert(
        "Erro",
        "Não foi possível carregar as reservas."
      );
    } finally {
      setCarregando(false);
    }
  }

  useFocusEffect(
    useCallback(() => {
      carregarReservas();
    }, [])
  );

  const quantidadeDias = new Date(
    anoAtual,
    mesAtual + 1,
    0
  ).getDate();

  const primeiroDia = new Date(
    anoAtual,
    mesAtual,
    1
  ).getDay();

  const dias = useMemo(() => {
    const lista = [];
    
    for (let i = 0; i < primeiroDia; i++) {
      lista.push(null);
    }

    for (
      let dia = 1;
      dia <= quantidadeDias;
      dia++
    ) {
      lista.push(dia);
    }

    return lista;
  }, [
    primeiroDia,
    quantidadeDias
  ]);

  function proximoMes() {
    if (mesAtual === 11) {
      setMesAtual(0);
      setAnoAtual(anoAtual + 1);
    } else {
      setMesAtual(mesAtual + 1);
    }
  }

  function mesAnterior() {
    if (mesAtual === 0) {
      setMesAtual(11);
      setAnoAtual(anoAtual - 1);
    } else {
      setMesAtual(mesAtual - 1);
    }
  }

  function irParaHoje() {
    const agora = new Date();
    setMesAtual(agora.getMonth());
    setAnoAtual(agora.getFullYear());
  }

  function obterDataReserva(reserva) {
    if (!reserva.reservaData) {
      return "";
    }

    return String(
      reserva.reservaData
    )
      .split("T")[0];
  }

  function reservasDoDia(dia) {
    if (!dia) {
      return [];
    }

    const mesFormatado = String(
      mesAtual + 1
    ).padStart(2, "0");

    const diaFormatado = String(
      dia
    ).padStart(2, "0");

    const dataAtual =
      `${anoAtual}-${mesFormatado}-${diaFormatado}`;

    return reservas
      .filter(
        (reserva) =>
          obterDataReserva(reserva) === dataAtual
      )
      .sort((a, b) => {
        const horaA = String(
          a.horaRetirada || ""
        );

        const horaB = String(
          b.horaRetirada || ""
        );

        return horaA.localeCompare(horaB);
      });
  }

  function ehHoje(dia) {
    if (!dia) {
      return false;
    }

    const agora = new Date();

    return (
      dia === agora.getDate() &&
      mesAtual === agora.getMonth() &&
      anoAtual === agora.getFullYear()
    );
  }

  function formatarHora(hora) {
    if (!hora) {
      return "";
    }

    return String(hora).substring(0, 5);
  }

  // Associa a reserva exclusivamente ao bloco de hora correspondente à sua hora de início (ex: 18h para 18:22)
  function reservasNoBlocoHorario(bloco) {
    const [hBloco] = bloco.split(":").map(Number); 

    return reservasSelecionadas.filter((reserva) => {
      if (!reserva.horaRetirada) return false;

      const [hIni] = formatarHora(reserva.horaRetirada).split(":").map(Number); 

      return hIni === hBloco;
    });
  }

  function abrirReservasDoDia(dia) {
    if (!dia) {
      return;
    }

    const reservasDia = reservasDoDia(dia);

    if (reservasDia.length === 0) {
      return;
    }

    setDiaSelecionado(dia);
    setReservasSelecionadas(reservasDia);
    setModalVisivel(true);
  }

  function fecharModal() {
    setModalVisivel(false);
    setDiaSelecionado(null);
    setReservasSelecionadas([]);
  }

  if (carregando) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        <View style={styles.header}>
          <Pressable
            onPress={() => navigation.goBack()}
            style={styles.voltar}
          >
            <Image
              source={require("../assets/seta.png")}
              style={styles.icon}
            />
          </Pressable>

          <Text style={styles.tituloHeader}>
            Calendário
          </Text>

          <View style={styles.espaco} />
        </View>

        <View style={styles.loading}>
          <ActivityIndicator
            size="large"
            color="#007A33"
          />

          <Text style={styles.loadingText}>
            Carregando reservas...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>


      <View style={styles.header}>
        <Pressable
          onPress={() => navigation.goBack()}
          style={styles.voltar}
        >
          <Image
            source={require("../assets/seta.png")}
            style={styles.icon}
          />
        </Pressable>

        <Text style={styles.tituloHeader}>
          Calendário
        </Text>

        <View style={styles.espaco} />
      </View>

      <View style={styles.container}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
        >


          <View style={styles.mesHeader}>
            <Pressable
              style={styles.navegacao}
              onPress={mesAnterior}
            >
              <Text style={styles.seta}>
                ‹
              </Text>
            </Pressable>

            <Text style={styles.mesTitulo}>
              {MESES[mesAtual]}{" "}
              {anoAtual}
            </Text>

            <Pressable
              style={styles.navegacao}
              onPress={proximoMes}
            >
              <Text style={styles.seta}>
                ›
              </Text>
            </Pressable>
          </View>


          <Pressable
            style={styles.botaoHoje}
            onPress={irParaHoje}
          >
            <Text style={styles.textoHoje}>
              Hoje
            </Text>
          </Pressable>

          {/* CALENDÁRIO */}

          <View style={styles.calendario}>

            {/* DIAS DA SEMANA */}

            <View style={styles.semana}>
              {DIAS_SEMANA.map(
                (dia) => (
                  <View
                    key={dia}
                    style={styles.cabecalhoDia}
                  >
                    <Text
                      style={styles.textoCabecalho}
                    >
                      {dia}
                    </Text>
                  </View>
                )
              )}
            </View>

            {/* DIAS */}

            <View style={styles.grade}>
              {dias.map(
                (dia, index) => {
                  const reservasDia =
                    reservasDoDia(dia);

                  const quantidadeReservas =
                    reservasDia.length;

                  return (
                    <Pressable
                      key={index}
                      style={[
                        styles.dia,

                        ehHoje(dia) &&
                        styles.diaHoje,

                        quantidadeReservas > 0 &&
                        styles.diaComReserva
                      ]}
                      onPress={() =>
                        abrirReservasDoDia(dia)
                      }
                      disabled={
                        !dia ||
                        quantidadeReservas === 0
                      }
                    >
                      {dia && (
                        <>
                          {/* NÚMERO DO DIA */}

                          <View
                            style={[
                              styles.numeroContainer,

                              ehHoje(dia) &&
                              styles.numeroHoje
                            ]}
                          >
                            <Text
                              style={[
                                styles.numeroDia,

                                ehHoje(dia) &&
                                styles.numeroDiaHoje
                              ]}
                            >
                              {dia}
                            </Text>
                          </View>

                          {/* QUANTIDADE DE RESERVAS */}

                          {quantidadeReservas > 0 && (
                            <View
                              style={
                                styles.contadorReservas
                              }
                            >
                              <Text
                                style={
                                  styles.numeroReservas
                                }
                              >
                                {quantidadeReservas}
                              </Text>

                              <Text
                                style={
                                  styles.textoReservas
                                }
                              >
                                {quantidadeReservas === 1
                                  ? "reserva"
                                  : "reservas"}
                              </Text>
                            </View>
                          )}
                        </>
                      )}
                    </Pressable>
                  );
                }
              )}
            </View>

          </View>


          <View style={styles.legenda}>
            <View style={styles.legendaItem}>
              <View style={styles.legendaCor} />

              <Text style={styles.legendaTexto}>
                Dia com reservas
              </Text>
            </View>

            <Text style={styles.info}>
              Toque em um dia com reservas para abrir a linha do tempo horária.
            </Text>
          </View>

        </ScrollView>
      </View>

      <Modal
        visible={modalVisivel}
        transparent
        animationType="fade"
        onRequestClose={fecharModal}
      >
        <View style={styles.modalFundo}>
          <View style={styles.modal}>

            {/* CABEÇALHO DO MODAL */}

            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitulo}>
                  Agenda do Dia
                </Text>

                <Text style={styles.modalData}>
                  {diaSelecionado} de{" "}
                  {MESES[mesAtual]}{" "}
                  {anoAtual}
                </Text>
              </View>

              <Pressable
                style={styles.fechar}
                onPress={fecharModal}
              >
                <Text style={styles.fecharTexto}>
                  ×
                </Text>
              </Pressable>
            </View>


            <ScrollView
              style={styles.listaModal}
              showsVerticalScrollIndicator={false}
            >
              {BLOCOS_HORARIOS.map((bloco) => {
                const reservasNoBloco = reservasNoBlocoHorario(bloco);
                const temOcupacao = reservasNoBloco.length > 0;

                return (
                  <View key={bloco} style={styles.linhaHorario}>
                    {/* HORA */}
                    <View style={styles.blocoHoraContainer}>
                      <Text style={styles.textoBlocoHora}>{bloco}</Text>
                    </View>

                    <View style={[styles.blocoConteudo, temOcupacao && styles.blocoOcupado]}>
                      {temOcupacao ? (
                        reservasNoBloco.map((res) => (
                          <View key={res.idReserva} style={styles.cardReservaHorario}>
                            <Text style={styles.recursoHorario}>
                              {res.nomeRecurso || "Recurso"}
                            </Text>
                            <Text style={styles.tempoHorario}>
                              {formatarHora(res.horaRetirada)} - {formatarHora(res.horaDevolucao)}
                            </Text>
                            <Text style={styles.responsavelHorario}>
                              Resp: {res.responsavelNome || "Não informado"}
                            </Text>
                          </View>
                        ))
                      ) : (
                        <Text style={styles.textoLivre}>Livre</Text>
                      )}
                    </View>
                  </View>
                );
              })}
            </ScrollView>

            {/* BOTÃO FECHAR */}

            <Pressable
              style={styles.botaoFecharModal}
              onPress={fecharModal}
            >
              <Text
                style={styles.textoBotaoFechar}
              >
                Fechar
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
    backgroundColor: "#FFFFFF",
  },

  container: {
    flex: 1,
    backgroundColor: "#CCFCE4",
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

  icon: {
    width: 28,
    height: 28,
    resizeMode: "contain",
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

  content: {
    padding: 15,
    paddingBottom: 30,
  },

  mesHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },

  mesTitulo: {
    fontSize: 23,
    fontWeight: "bold",
    color: "#007A33",
  },

  navegacao: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#FFF",
    justifyContent: "center",
    alignItems: "center",
  },

  seta: {
    fontSize: 32,
    color: "#007A33",
    lineHeight: 34,
  },

  botaoHoje: {
    alignSelf: "center",
    backgroundColor: "#FFF",
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 20,
    marginBottom: 15,
  },

  textoHoje: {
    color: "#007A33",
    fontWeight: "bold",
  },

  calendario: {
    backgroundColor: "#FFF",
    borderRadius: 12,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#DDEEE5",
  },

  semana: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#DDEEE5",
  },

  cabecalhoDia: {
    flex: 1,
    minHeight: 40,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F7FFFA",
  },

  textoCabecalho: {
    fontSize: 12,
    fontWeight: "bold",
    color: "#555",
  },

  grade: {
    flexDirection: "row",
    flexWrap: "wrap",
  },

  dia: {
    width: `${100 / 7}%`,
    minHeight: 100,
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderColor: "#E5E5E5",
    padding: 5,
    backgroundColor: "#FFF",
  },

  diaHoje: {
    backgroundColor: "#F0FFF6",
  },

  diaComReserva: {
    backgroundColor: "#F8FFFB",
  },

  numeroContainer: {
    width: 27,
    height: 27,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 7,
  },

  numeroHoje: {
    backgroundColor: "#007A33",
  },

  numeroDia: {
    fontSize: 13,
    fontWeight: "600",
    color: "#333",
  },

  numeroDiaHoje: {
    color: "#FFF",
  },

  contadorReservas: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#CCFCE4",
    borderRadius: 8,
    paddingVertical: 7,
    paddingHorizontal: 3,
    borderLeftWidth: 3,
    borderLeftColor: "#007A33",
  },

  numeroReservas: {
    fontSize: 17,
    fontWeight: "bold",
    color: "#007A33",
  },

  textoReservas: {
    fontSize: 9,
    fontWeight: "600",
    color: "#00652A",
    marginTop: 1,
  },

  legenda: {
    marginTop: 15,
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 15,
  },

  legendaItem: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },

  legendaCor: {
    width: 12,
    height: 12,
    borderRadius: 3,
    backgroundColor: "#CCFCE4",
    borderLeftWidth: 3,
    borderLeftColor: "#007A33",
    marginRight: 8,
  },

  legendaTexto: {
    fontSize: 13,
    fontWeight: "600",
    color: "#333",
  },

  info: {
    fontSize: 12,
    color: "#777",
  },

  loading: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#CCFCE4",
  },

  loadingText: {
    marginTop: 10,
    fontSize: 15,
    color: "#007A33",
    fontWeight: "600",
  },

  modalFundo: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.45)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },

  modal: {
    width: "100%",
    maxWidth: 550,
    maxHeight: "85%",
    backgroundColor: "#FFF",
    borderRadius: 18,
    padding: 20,
  },

  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 15,
  },

  modalTitulo: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#007A33",
  },

  modalData: {
    fontSize: 14,
    color: "#666",
    marginTop: 3,
  },

  fechar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#F2F2F2",
    justifyContent: "center",
    alignItems: "center",
  },

  fecharTexto: {
    fontSize: 27,
    color: "#555",
    lineHeight: 29,
  },

  listaModal: {
    marginBottom: 15,
    borderTopWidth: 1,
    borderTopColor: "#EAEAEA",
  },

  // ESTILOS DA GRADE HORÁRIA (LINHA DO TEMPO)
  linhaHorario: {
    flexDirection: "row",
    minHeight: 65,
    borderBottomWidth: 1,
    borderBottomColor: "#EAEAEA",
    alignItems: "stretch",
  },

  blocoHoraContainer: {
    width: 65,
    justifyContent: "flex-start",
    paddingTop: 8,
    alignItems: "center",
    borderRightWidth: 1,
    borderRightColor: "#EAEAEA",
    backgroundColor: "#FAFAFA",
  },

  textoBlocoHora: {
    fontSize: 13,
    fontWeight: "bold",
    color: "#666",
  },

  blocoConteudo: {
    flex: 1,
    padding: 6,
    justifyContent: "center",
    backgroundColor: "#FFF",
  },

  blocoOcupado: {
    backgroundColor: "#F0FFF6",
  },

  cardReservaHorario: {
    backgroundColor: "#CCFCE4",
    borderLeftWidth: 4,
    borderLeftColor: "#007A33",
    borderRadius: 8,
    padding: 8,
    marginBottom: 4,
  },

  recursoHorario: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#00652A",
  },

  tempoHorario: {
    fontSize: 12,
    fontWeight: "600",
    color: "#333",
    marginTop: 2,
  },

  responsavelHorario: {
    fontSize: 11,
    color: "#555",
    marginTop: 2,
  },

  textoLivre: {
    fontSize: 12,
    color: "#AAA",
    fontStyle: "italic",
    marginLeft: 6,
  },

  botaoFecharModal: {
    backgroundColor: "#007A33",
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: "center",
  },

  textoBotaoFechar: {
    color: "#FFF",
    fontSize: 16,
    fontWeight: "bold",
  },

});