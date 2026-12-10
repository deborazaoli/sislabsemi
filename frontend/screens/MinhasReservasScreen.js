import React, { useState, useCallback } from "react";

import {
  View,
  Text,
  FlatList,
  StyleSheet,
  Pressable,
  Image,
  TextInput,
  Modal,
  Platform,
  ScrollView,
  ActivityIndicator
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import DateTimePicker from "@react-native-community/datetimepicker";

import API_URL, { apiFetch } from "../services/api";

const formatTime = (date) => {
  const h = String(date.getHours()).padStart(2, "0");
  const m = String(date.getMinutes()).padStart(2, "0");
  return `${h}:${m}:00`;
};

const formatTimeCurto = (date) => {
  if (!date) return "";
  const h = String(date.getHours()).padStart(2, "0");
  const m = String(date.getMinutes()).padStart(2, "0");
  return `${h}:${m}`;
};

const formatDate = (date) => {
  const ano = date.getFullYear();
  const mes = String(date.getMonth() + 1).padStart(2, "0");
  const dia = String(date.getDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
};

const dataSemHora = (date) => {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
};

const obterMinutosDoDia = (date) => {
  return date.getHours() * 60 + date.getMinutes();
};

const parseDataReserva = (valorData) => {
  if (!valorData) return new Date();
  const texto = String(valorData).trim();

  if (/^\d{2}\/\d{2}\/\d{4}$/.test(texto)) {
    const [dia, mes, ano] = texto.split("/").map(Number);
    return new Date(ano, mes - 1, dia);
  }

  const limpo = texto.split("T")[0];
  const partes = limpo.split("-");
  if (partes.length === 3 && partes[0].length === 4) {
    const [ano, mes, dia] = partes.map(Number);
    return new Date(ano, mes - 1, dia);
  }

  const parsed = new Date(texto);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
};

const parseHoraReserva = (valorHora) => {
  const base = new Date();
  base.setSeconds(0);
  base.setMilliseconds(0);

  if (!valorHora) return base;

  const partes = String(valorHora).trim().split(":");
  if (partes.length >= 2) {
    const h = Number(partes[0]);
    const m = Number(partes[1]);
    if (!Number.isNaN(h) && !Number.isNaN(m)) {
      base.setHours(h, m, 0, 0);
    }
  }

  return base;
};

const mapearTipoInicial = (item) => {
  const bruto = String(
    item?.tipoRecurso ??
      item?.categoriaRecurso ??
      item?.tipo ??
      item?.categoria ??
      ""
  ).toLowerCase();

  if (bruto.includes("laborat")) return "Laboratório";
  if (bruto.includes("equip")) return "Equipamento";
  if (bruto.includes("sala")) return "Sala";

  const nome = String(
    item?.nomeRecurso ?? item?.recursoNome ?? item?.nome ?? ""
  ).toLowerCase();

  if (nome.includes("laborat")) return "Laboratório";
  if (nome.includes("equip")) return "Equipamento";
  return "Sala";
};

export default function MinhasReservasScreen({ navigation, route }) {
  const [reservas, setReservas] = useState([]);
  const [filtro, setFiltro] = useState("Geral");

  const filtros = ["Geral", "Salas", "Laboratórios", "Equipamentos"];

  // Estado da reserva em edição
  const [editando, setEditando] = useState(null);
  const [dataEdicao, setDataEdicao] = useState(new Date());
  const [horaInicioEdicao, setHoraInicioEdicao] = useState(new Date());
  const [horaFimEdicao, setHoraFimEdicao] = useState(new Date());

  // Estados temporários para seletores de horário
  const [tempHoraInicio, setTempHoraInicio] = useState(new Date());
  const [tempHoraFim, setTempHoraFim] = useState(new Date());

  const [showDate, setShowDate] = useState(false);
  const [showInicio, setShowInicio] = useState(false);
  const [showFim, setShowFim] = useState(false);

  // Tipo e recurso na edição
  const [tipoEdicao, setTipoEdicao] = useState("Sala");
  const [recursoEdicao, setRecursoEdicao] = useState("");
  const [listaRecursos, setListaRecursos] = useState([]);
  const [buscaRecurso, setBuscaRecurso] = useState("");
  const [tipoAberto, setTipoAberto] = useState(false);
  const [recursoAberto, setRecursoAberto] = useState(false);
  const [carregandoRecursos, setCarregandoRecursos] = useState(false);
  const [salvandoEdicao, setSalvandoEdicao] = useState(false);

  const [alerta, setAlerta] = useState({
    visivel: false,
    titulo: "",
    mensagem: "",
    tipo: "normal"
  });

  const [alertaIdReserva, setAlertaIdReserva] = useState(null);

  const usuario = route?.params?.usuario;
  const idUsuario = usuario?.idUsuario;

  const formatarData = (data) => {
    if (!data) return "";

    const valor = String(data).trim();

    if (/^\d{2}\/\d{2}\/\d{4}$/.test(valor)) {
      return valor;
    }

    const dataSemHorario = valor.split("T")[0];
    const partes = dataSemHorario.split("-");

    if (partes.length === 3 && partes[0].length === 4) {
      const [ano, mes, dia] = partes;
      return `${dia}/${mes}/${ano}`;
    }

    return dataSemHorario;
  };

  const formatarHora = (hora) => {
    if (!hora) return "";
    const partes = String(hora).trim().split(":");
    if (partes.length >= 2) {
      return `${partes[0]}:${partes[1]}`;
    }
    return hora;
  };

  const dataJaPassou = (dataReserva) => {
    if (!dataReserva) return false;

    const valor = String(dataReserva).trim();
    let ano, mes, dia;

    if (/^\d{2}\/\d{2}\/\d{4}$/.test(valor)) {
      const partes = valor.split("/");
      dia = partes[0];
      mes = partes[1];
      ano = partes[2];
    } else {
      const dataSemHorario = valor.split("T")[0];
      const partes = dataSemHorario.split("-");
      if (partes.length === 3 && partes[0].length === 4) {
        ano = partes[0];
        mes = partes[1];
        dia = partes[2];
      } else {
        return false;
      }
    }

    const dReserva = new Date(`${ano}-${mes}-${dia}T00:00:00`);
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);

    return dReserva < hoje;
  };

  const getStatusReal = (item) => {
    if (item.statusReserva === "ativa" && dataJaPassou(item.reservaData)) {
      return "finalizada";
    }
    return item.statusReserva;
  };

  const getNomeRecurso = (item) => {
    return (
      item.nomeRecurso ??
      item.recursoNome ??
      item.nome ??
      item.descricaoRecurso ??
      item.tipoRecurso ??
      "Recurso"
    );
  };

  const getCategoriaReserva = (item) => {
    const categoria = String(
      item.tipoRecurso ??
        item.categoriaRecurso ??
        item.tipo ??
        item.categoria ??
        item.tipoReserva ??
        item.recursoTipo ??
        item.nomeTipoRecurso ??
        ""
    ).toLowerCase();

    if (categoria.includes("laborat")) return "Laboratórios";
    if (categoria.includes("equip")) return "Equipamentos";
    if (categoria.includes("sala")) return "Salas";

    const nome = String(getNomeRecurso(item)).toLowerCase();

    if (nome.includes("laborat")) return "Laboratórios";
    if (nome.includes("equip")) return "Equipamentos";
    if (nome.includes("sala")) return "Salas";

    return "Outros";
  };

  const reservasFiltradas =
    filtro === "Geral"
      ? reservas
      : reservas.filter((item) => getCategoriaReserva(item) === filtro);

  const mostrarAlerta = (titulo, mensagem, tipo = "normal") => {
    setAlerta({
      visivel: true,
      titulo,
      mensagem,
      tipo
    });
  };

  const fecharAlerta = () => {
    setAlerta({
      visivel: false,
      titulo: "",
      mensagem: "",
      tipo: "normal"
    });
  };

  const getStatusColor = (status) => {
    switch (status) {
      case "ativa":
        return "#007A33";
      case "cancelada":
        return "#E53935";
      case "finalizada":
        return "#6B7280";
      default:
        return "#007A33";
    }
  };

  const getStatusText = (status) => {
    switch (status) {
      case "ativa":
        return "Ativa";
      case "cancelada":
        return "Cancelada";
      case "finalizada":
        return "Finalizada";
      default:
        return status;
    }
  };

  const carregar = () => {
    if (!idUsuario) {
      console.log("ID do usuário não encontrado.");
      return;
    }

    apiFetch(`${API_URL}/reservas/usuario/${idUsuario}`)
      .then((res) => {
        if (!res.ok) {
          throw new Error("Não foi possível carregar as reservas.");
        }
        return res.json();
      })
      .then(setReservas)
      .catch((err) => {
        console.log("Erro ao carregar reservas:", err);
      });
  };

  useFocusEffect(
    useCallback(() => {
      carregar();
    }, [idUsuario])
  );

  // Busca recursos disponíveis para o dia, horário e tipo escolhidos na edição
  const buscarRecursosEdicao = async ({
    tipoSelecionado = tipoEdicao,
    dataSelecionada = dataEdicao,
    inicioSelecionado = horaInicioEdicao,
    fimSelecionado = horaFimEdicao,
    recursoAtualId = null,
    reservaItem = editando
  } = {}) => {
    if (!tipoSelecionado || !inicioSelecionado || !fimSelecionado) {
      setListaRecursos([]);
      setRecursoEdicao("");
      return;
    }

    const hoje = dataSemHora(new Date());
    const dataConsulta = dataSemHora(dataSelecionada);

    if (dataConsulta < hoje) {
      setListaRecursos([]);
      setRecursoEdicao("");
      return;
    }

    const minInicio = obterMinutosDoDia(inicioSelecionado);
    const minFim = obterMinutosDoDia(fimSelecionado);

    if (minFim <= minInicio || minFim - minInicio < 30) {
      setListaRecursos([]);
      setRecursoEdicao("");
      return;
    }

    try {
      setCarregandoRecursos(true);

      const url =
        `${API_URL}/recursos/disponiveis` +
        `?tipo=${encodeURIComponent(tipoSelecionado)}` +
        `&data=${encodeURIComponent(formatDate(dataSelecionada))}` +
        `&horaRetirada=${encodeURIComponent(formatTime(inicioSelecionado))}` +
        `&horaDevolucao=${encodeURIComponent(formatTime(fimSelecionado))}`;

      const res = await apiFetch(url);
      const json = await res.json();

      if (!res.ok) {
        throw new Error(json.message || "Não foi possível carregar os recursos.");
      }

      let recursos = Array.isArray(json) ? json : json.recursos || [];

      // Se a reserva editada já ocupava esse recurso no mesmo dia/horário, mantém na lista
      const mesmoDiaOriginal =
        reservaItem &&
        formatDate(dataSelecionada) ===
          formatDate(parseDataReserva(reservaItem.reservaData));
      const mesmoHorarioOriginal =
        reservaItem &&
        formatTime(inicioSelecionado) ===
          formatTime(parseHoraReserva(reservaItem.horaRetirada)) &&
        formatTime(fimSelecionado) ===
          formatTime(parseHoraReserva(reservaItem.horaDevolucao));

      if (
        reservaItem?.idRecurso &&
        mesmoDiaOriginal &&
        mesmoHorarioOriginal &&
        mapearTipoInicial(reservaItem) === tipoSelecionado &&
        !recursos.some((r) => String(r.idRecurso) === String(reservaItem.idRecurso))
      ) {
        recursos = [
          {
            idRecurso: reservaItem.idRecurso,
            nome: getNomeRecurso(reservaItem),
            localizacao: reservaItem.localizacao || ""
          },
          ...recursos
        ];
      }

      setListaRecursos(recursos);

      const alvoId = recursoAtualId ?? recursoEdicao;
      if (alvoId && recursos.some((r) => String(r.idRecurso) === String(alvoId))) {
        setRecursoEdicao(String(alvoId));
      } else {
        setRecursoEdicao("");
      }
    } catch (error) {
      console.log("Erro ao buscar recursos na edição:", error);
      setListaRecursos([]);
      setRecursoEdicao("");
    } finally {
      setCarregandoRecursos(false);
    }
  };

  const abrirModalEdicao = (item) => {
    const dataIni = parseDataReserva(item.reservaData);
    const hIni = parseHoraReserva(item.horaRetirada);
    const hFim = parseHoraReserva(item.horaDevolucao);
    const tipoIni = mapearTipoInicial(item);
    const idRecIni = item.idRecurso ? String(item.idRecurso) : "";

    setEditando(item);
    setDataEdicao(dataIni);
    setHoraInicioEdicao(hIni);
    setHoraFimEdicao(hFim);
    setTempHoraInicio(hIni);
    setTempHoraFim(hFim);
    setTipoEdicao(tipoIni);
    setRecursoEdicao(idRecIni);
    setBuscaRecurso("");
    setTipoAberto(false);
    setRecursoAberto(false);
    setShowDate(false);
    setShowInicio(false);
    setShowFim(false);

    buscarRecursosEdicao({
      tipoSelecionado: tipoIni,
      dataSelecionada: dataIni,
      inicioSelecionado: hIni,
      fimSelecionado: hFim,
      recursoAtualId: idRecIni,
      reservaItem: item
    });
  };

  const fecharModalEdicao = () => {
    setEditando(null);
    setTipoAberto(false);
    setRecursoAberto(false);
    setShowDate(false);
    setShowInicio(false);
    setShowFim(false);
  };

  const selecionarTipoEdicao = (novoTipo) => {
    setTipoEdicao(novoTipo);
    setRecursoEdicao("");
    setBuscaRecurso("");
    setTipoAberto(false);
    setRecursoAberto(false);

    buscarRecursosEdicao({
      tipoSelecionado: novoTipo,
      dataSelecionada: dataEdicao,
      inicioSelecionado: horaInicioEdicao,
      fimSelecionado: horaFimEdicao,
      recursoAtualId: ""
    });
  };

  const nomeRecursoSelecionado = () => {
    if (!recursoEdicao) return "Selecione o recurso";
    const encontrado = listaRecursos.find(
      (r) => String(r.idRecurso) === String(recursoEdicao)
    );
    if (encontrado) {
      return encontrado.localizacao
        ? `${encontrado.nome} (${encontrado.localizacao})`
        : encontrado.nome;
    }
    return getNomeRecurso(editando);
  };

  const recursosFiltrados = listaRecursos.filter((item) => {
    const termo = buscaRecurso.toLowerCase();
    return (
      String(item.nome || "").toLowerCase().includes(termo) ||
      String(item.localizacao || "").toLowerCase().includes(termo)
    );
  });

  // --- CONTROLES DE DATA ---
  const alterarDataEdicao = (event, selectedDate) => {
    if (Platform.OS === "android") {
      setShowDate(false);
      if (event.type !== "set" || !selectedDate) return;
    }

    if (selectedDate) {
      setDataEdicao(selectedDate);
      setRecursoEdicao("");
      setRecursoAberto(false);

      buscarRecursosEdicao({
        tipoSelecionado: tipoEdicao,
        dataSelecionada: selectedDate,
        inicioSelecionado: horaInicioEdicao,
        fimSelecionado: horaFimEdicao,
        recursoAtualId: ""
      });
    }
  };

  // --- CONTROLES DE HORA INÍCIO ---
  const abrirSeletorInicio = () => {
    setTempHoraInicio(horaInicioEdicao || new Date());
    setShowInicio(true);
  };

  const confirmarHoraInicio = (horaEscolhida) => {
    setShowInicio(false);
    setHoraInicioEdicao(horaEscolhida);
    setRecursoEdicao("");
    setRecursoAberto(false);

    buscarRecursosEdicao({
      tipoSelecionado: tipoEdicao,
      dataSelecionada: dataEdicao,
      inicioSelecionado: horaEscolhida,
      fimSelecionado: horaFimEdicao,
      recursoAtualId: ""
    });
  };

  const aoMudarHoraInicio = (event, selectedTime) => {
    if (Platform.OS === "android") {
      if (event.type === "set" && selectedTime) {
        confirmarHoraInicio(selectedTime);
      } else if (event.type === "dismissed") {
        setShowInicio(false);
      }
    } else if (selectedTime) {
      setTempHoraInicio(selectedTime);
    }
  };

  // --- CONTROLES DE HORA FIM ---
  const abrirSeletorFim = () => {
    setTempHoraFim(horaFimEdicao || horaInicioEdicao || new Date());
    setShowFim(true);
  };

  const confirmarHoraFim = (horaEscolhida) => {
    setShowFim(false);
    setHoraFimEdicao(horaEscolhida);
    setRecursoEdicao("");
    setRecursoAberto(false);

    buscarRecursosEdicao({
      tipoSelecionado: tipoEdicao,
      dataSelecionada: dataEdicao,
      inicioSelecionado: horaInicioEdicao,
      fimSelecionado: horaEscolhida,
      recursoAtualId: ""
    });
  };

  const aoMudarHoraFim = (event, selectedTime) => {
    if (Platform.OS === "android") {
      if (event.type === "set" && selectedTime) {
        confirmarHoraFim(selectedTime);
      } else if (event.type === "dismissed") {
        setShowFim(false);
      }
    } else if (selectedTime) {
      setTempHoraFim(selectedTime);
    }
  };

  // --- CONTROLES WEB ---
  const criarHoraWeb = (valor) => {
    const [hora, minuto] = valor.split(":").map(Number);
    const novaHora = new Date(dataEdicao);
    novaHora.setHours(hora, minuto, 0, 0);
    return novaHora;
  };

  const atualizarDataWeb = (event) => {
    const valor = event.target.value;
    if (!valor) return;
    const [ano, mes, dia] = valor.split("-").map(Number);
    const novaData = new Date(ano, mes - 1, dia);
    setDataEdicao(novaData);
    setRecursoEdicao("");

    buscarRecursosEdicao({
      tipoSelecionado: tipoEdicao,
      dataSelecionada: novaData,
      inicioSelecionado: horaInicioEdicao,
      fimSelecionado: horaFimEdicao,
      recursoAtualId: ""
    });
  };

  const atualizarHoraInicioWeb = (event) => {
    const valor = event.target.value;
    if (!valor) return;
    const novaHora = criarHoraWeb(valor);
    setHoraInicioEdicao(novaHora);
    setRecursoEdicao("");

    buscarRecursosEdicao({
      tipoSelecionado: tipoEdicao,
      dataSelecionada: dataEdicao,
      inicioSelecionado: novaHora,
      fimSelecionado: horaFimEdicao,
      recursoAtualId: ""
    });
  };

  const atualizarHoraFimWeb = (event) => {
    const valor = event.target.value;
    if (!valor) return;
    const novaHora = criarHoraWeb(valor);
    setHoraFimEdicao(novaHora);
    setRecursoEdicao("");

    buscarRecursosEdicao({
      tipoSelecionado: tipoEdicao,
      dataSelecionada: dataEdicao,
      inicioSelecionado: horaInicioEdicao,
      fimSelecionado: novaHora,
      recursoAtualId: ""
    });
  };

  const validarEdicao = () => {
    const agora = new Date();
    const hoje = dataSemHora(agora);
    const dataSel = dataSemHora(dataEdicao);

    if (dataSel < hoje) {
      mostrarAlerta(
        "Data inválida",
        "Não é possível agendar ou editar para uma data passada.",
        "erro"
      );
      return false;
    }

    const minInicio = obterMinutosDoDia(horaInicioEdicao);
    const minFim = obterMinutosDoDia(horaFimEdicao);

    if (
      dataSel.getTime() === hoje.getTime() &&
      minInicio < obterMinutosDoDia(agora)
    ) {
      mostrarAlerta(
        "Horário inválido",
        "A hora de início já passou. Escolha o horário atual ou um horário futuro.",
        "erro"
      );
      return false;
    }

    if (minFim <= minInicio) {
      mostrarAlerta(
        "Horário inválido",
        "A hora de fim deve ser depois da hora de início.",
        "erro"
      );
      return false;
    }

    if (minFim - minInicio < 30) {
      mostrarAlerta(
        "Duração inválida",
        "A reserva deve ter duração mínima de 30 minutos.",
        "erro"
      );
      return false;
    }

    if (!recursoEdicao) {
      mostrarAlerta(
        "Recurso obrigatório",
        "Selecione um recurso disponível para esse dia e horário.",
        "erro"
      );
      return false;
    }

    return true;
  };

  const salvarEdicao = async () => {
    if (!editando || salvandoEdicao) return;
    if (!validarEdicao()) return;

    try {
      setSalvandoEdicao(true);

      const resposta = await apiFetch(
        `${API_URL}/reservas/${editando.idReserva}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            reservaData: formatDate(dataEdicao),
            horaRetirada: formatTime(horaInicioEdicao),
            horaDevolucao: formatTime(horaFimEdicao),
            idRecurso: recursoEdicao
          })
        }
      );

      const data = await resposta.json();

      if (!resposta.ok) {
        if (resposta.status === 409) {
          setRecursoEdicao("");
          await buscarRecursosEdicao({ recursoAtualId: "" });
        }

        mostrarAlerta(
          "Erro",
          data.message || "Não foi possível editar a reserva.",
          "erro"
        );
        return;
      }

      fecharModalEdicao();
      carregar();

      mostrarAlerta(
        "Sucesso",
        "Reserva atualizada com sucesso.",
        "sucesso"
      );
    } catch (error) {
      console.log("Erro ao editar reserva:", error);

      mostrarAlerta(
        "Erro",
        "Não foi possível conectar ao servidor.",
        "erro"
      );
    } finally {
      setSalvandoEdicao(false);
    }
  };

  const cancelarReserva = (id) => {
    mostrarAlerta(
      "Cancelar reserva",
      "Realmente deseja cancelar essa reserva?",
      "confirmacao"
    );

    setAlertaIdReserva(id);
  };

  const confirmarCancelamento = async () => {
    const id = alertaIdReserva;

    fecharAlerta();
    setAlertaIdReserva(null);

    try {
      const resposta = await apiFetch(
        `${API_URL}/reservas/cancelar/${id}`,
        {
          method: "PUT"
        }
      );

      if (!resposta.ok) {
        const data = await resposta.json();

        mostrarAlerta(
          "Erro",
          data.message || "Não foi possível cancelar a reserva.",
          "erro"
        );
        return;
      }

      carregar();
    } catch (error) {
      console.log("Erro ao cancelar reserva:", error);

      mostrarAlerta(
        "Erro",
        "Não foi possível conectar ao servidor.",
        "erro"
      );
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      {/* HEADER */}
      <View style={styles.header}>
        <Pressable
          onPress={() => navigation.goBack()}
          style={styles.backButton}
        >
          <Image
            source={require("../assets/seta.png")}
            style={styles.backIcon}
          />
        </Pressable>

        <Text style={styles.logo}>Minhas Reservas</Text>

        <View style={styles.headerRightPlaceholder} />
      </View>

      {/* CONTEÚDO */}
      <View style={styles.container}>
        <View style={styles.content}>
          {/* FILTROS */}
          <View style={styles.filterContainer}>
            <FlatList
              horizontal
              data={filtros}
              keyExtractor={(item) => item}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterList}
              renderItem={({ item }) => (
                <Pressable
                  onPress={() => setFiltro(item)}
                  style={[
                    styles.filterButton,
                    filtro === item && styles.filterButtonActive
                  ]}
                >
                  <Text
                    style={[
                      styles.filterText,
                      filtro === item && styles.filterTextActive
                    ]}
                  >
                    {item}
                  </Text>
                  {item === "Geral" && (
                    <View
                      style={[
                        styles.filterCount,
                        filtro === item && styles.filterCountActive
                      ]}
                    >
                      <Text
                        style={[
                          styles.filterCountText,
                          filtro === item && styles.filterCountTextActive
                        ]}
                      >
                        {reservas.length}
                      </Text>
                    </View>
                  )}
                </Pressable>
              )}
            />
          </View>

          {/* LISTA DE RESERVAS */}
          <FlatList
            data={reservasFiltradas}
            keyExtractor={(item) => item.idReserva.toString()}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 20 }}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Text style={styles.emptyTitle}>
                  {reservas.length === 0
                    ? "Nenhuma reserva encontrada"
                    : `Nenhuma reserva de ${filtro.toLowerCase()}`}
                </Text>

                <Text style={styles.emptyText}>
                  {reservas.length === 0
                    ? "Suas reservas aparecerão aqui quando você fizer uma."
                    : "Tente selecionar outra categoria."}
                </Text>
              </View>
            }
            renderItem={({ item }) => {
              const statusReal = getStatusReal(item);
              const color = getStatusColor(statusReal);
              const statusText = getStatusText(statusReal);
              const jaPassou = dataJaPassou(item.reservaData);

              return (
                <View style={[styles.card, { borderLeftColor: color }]}>
                  <View style={styles.cardTop}>
                    <View style={styles.categoryBadge}>
                      <Text style={styles.categoryBadgeText}>
                        {getCategoriaReserva(item)}
                      </Text>
                    </View>

                    <Text style={styles.date}>
                      {formatarData(item.reservaData)}
                    </Text>
                  </View>

                  <Text style={styles.recursoNome}>{getNomeRecurso(item)}</Text>

                  <Text style={styles.text}>
                    Horário: {formatarHora(item.horaRetirada)} às{" "}
                    {formatarHora(item.horaDevolucao)}
                  </Text>

                  <Text style={styles.text}>
                    Responsável: {item.responsavelNome}
                  </Text>

                  <Text style={[styles.status, { color }]}>
                    Status: {statusText}
                  </Text>

                  {item.statusReserva === "ativa" && !jaPassou && (
                    <View style={styles.actions}>
                      <Pressable onPress={() => abrirModalEdicao(item)}>
                        <Text style={styles.actionText}>Editar</Text>
                      </Pressable>

                      <Pressable
                        onPress={() => cancelarReserva(item.idReserva)}
                      >
                        <Text style={styles.cancelText}>Cancelar</Text>
                      </Pressable>
                    </View>
                  )}
                </View>
              );
            }}
          />
        </View>
      </View>

      {/* MODAL DE EDIÇÃO NO ESTILO DE CRIAR RESERVA */}
      <Modal
        visible={!!editando}
        transparent
        animationType="fade"
        onRequestClose={fecharModalEdicao}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Editar Reserva</Text>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {/* DATA */}
              <Text style={styles.fieldLabel}>Data da reserva</Text>
              {Platform.OS === "web" ? (
                <View style={styles.webInputContainer}>
                  <input
                    type="date"
                    value={formatDate(dataEdicao)}
                    min={formatDate(new Date())}
                    onChange={atualizarDataWeb}
                    style={styles.webInput}
                  />
                </View>
              ) : (
                <>
                  <Pressable
                    style={styles.pickerField}
                    onPress={() => setShowDate(true)}
                  >
                    <Text style={styles.pickerFieldText}>
                      {dataEdicao.toLocaleDateString("pt-BR")}
                    </Text>
                  </Pressable>

                  {showDate && Platform.OS === "android" && (
                    <DateTimePicker
                      value={dataEdicao}
                      mode="date"
                      display="default"
                      minimumDate={new Date()}
                      onChange={alterarDataEdicao}
                    />
                  )}

                  {showDate && Platform.OS === "ios" && (
                    <Modal transparent animationType="fade" visible={showDate}>
                      <View style={styles.pickerModalOverlay}>
                        <View style={styles.pickerModalCard}>
                          <Text style={styles.pickerModalTitle}>
                            Selecione a Data
                          </Text>
                          <DateTimePicker
                            value={dataEdicao}
                            mode="date"
                            display="spinner"
                            minimumDate={new Date()}
                            onChange={alterarDataEdicao}
                            textColor="#333"
                          />
                          <Pressable
                            style={styles.pickerConfirmBtn}
                            onPress={() => setShowDate(false)}
                          >
                            <Text style={styles.pickerConfirmText}>
                              Confirmar
                            </Text>
                          </Pressable>
                        </View>
                      </View>
                    </Modal>
                  )}
                </>
              )}

              {/* HORÁRIOS INÍCIO E FIM */}
              <View style={styles.horariosRow}>
                <View style={styles.horarioCol}>
                  <Text style={styles.fieldLabel}>Início</Text>
                  {Platform.OS === "web" ? (
                    <View style={styles.webInputContainer}>
                      <input
                        type="time"
                        value={formatTimeCurto(horaInicioEdicao)}
                        onChange={atualizarHoraInicioWeb}
                        style={styles.webInput}
                      />
                    </View>
                  ) : (
                    <>
                      <Pressable
                        style={styles.pickerField}
                        onPress={abrirSeletorInicio}
                      >
                        <Text style={styles.pickerFieldText}>
                          {formatTimeCurto(horaInicioEdicao)}
                        </Text>
                      </Pressable>

                      {showInicio && Platform.OS === "android" && (
                        <DateTimePicker
                          value={tempHoraInicio}
                          mode="time"
                          is24Hour={true}
                          display="default"
                          onChange={aoMudarHoraInicio}
                        />
                      )}

                      {showInicio && Platform.OS === "ios" && (
                        <Modal
                          transparent
                          animationType="fade"
                          visible={showInicio}
                        >
                          <View style={styles.pickerModalOverlay}>
                            <View style={styles.pickerModalCard}>
                              <Text style={styles.pickerModalTitle}>
                                Horário de Início
                              </Text>
                              <DateTimePicker
                                value={tempHoraInicio}
                                mode="time"
                                is24Hour={true}
                                display="spinner"
                                onChange={aoMudarHoraInicio}
                                textColor="#333"
                              />
                              <View style={styles.pickerActions}>
                                <Pressable
                                  style={styles.pickerCancelBtn}
                                  onPress={() => setShowInicio(false)}
                                >
                                  <Text style={styles.pickerCancelText}>
                                    Cancelar
                                  </Text>
                                </Pressable>
                                <Pressable
                                  style={styles.pickerConfirmBtn}
                                  onPress={() =>
                                    confirmarHoraInicio(tempHoraInicio)
                                  }
                                >
                                  <Text style={styles.pickerConfirmText}>
                                    Confirmar
                                  </Text>
                                </Pressable>
                              </View>
                            </View>
                          </View>
                        </Modal>
                      )}
                    </>
                  )}
                </View>

                <View style={styles.horarioCol}>
                  <Text style={styles.fieldLabel}>Fim</Text>
                  {Platform.OS === "web" ? (
                    <View style={styles.webInputContainer}>
                      <input
                        type="time"
                        value={formatTimeCurto(horaFimEdicao)}
                        onChange={atualizarHoraFimWeb}
                        style={styles.webInput}
                      />
                    </View>
                  ) : (
                    <>
                      <Pressable
                        style={styles.pickerField}
                        onPress={abrirSeletorFim}
                      >
                        <Text style={styles.pickerFieldText}>
                          {formatTimeCurto(horaFimEdicao)}
                        </Text>
                      </Pressable>

                      {showFim && Platform.OS === "android" && (
                        <DateTimePicker
                          value={tempHoraFim}
                          mode="time"
                          is24Hour={true}
                          display="default"
                          onChange={aoMudarHoraFim}
                        />
                      )}

                      {showFim && Platform.OS === "ios" && (
                        <Modal
                          transparent
                          animationType="fade"
                          visible={showFim}
                        >
                          <View style={styles.pickerModalOverlay}>
                            <View style={styles.pickerModalCard}>
                              <Text style={styles.pickerModalTitle}>
                                Horário de Fim
                              </Text>
                              <DateTimePicker
                                value={tempHoraFim}
                                mode="time"
                                is24Hour={true}
                                display="spinner"
                                onChange={aoMudarHoraFim}
                                textColor="#333"
                              />
                              <View style={styles.pickerActions}>
                                <Pressable
                                  style={styles.pickerCancelBtn}
                                  onPress={() => setShowFim(false)}
                                >
                                  <Text style={styles.pickerCancelText}>
                                    Cancelar
                                  </Text>
                                </Pressable>
                                <Pressable
                                  style={styles.pickerConfirmBtn}
                                  onPress={() =>
                                    confirmarHoraFim(tempHoraFim)
                                  }
                                >
                                  <Text style={styles.pickerConfirmText}>
                                    Confirmar
                                  </Text>
                                </Pressable>
                              </View>
                            </View>
                          </View>
                        </Modal>
                      )}
                    </>
                  )}
                </View>
              </View>

              {/* TIPO DE RECURSO (SALA / LABORATÓRIO / EQUIPAMENTO) */}
              <Text style={styles.fieldLabel}>Tipo de recurso</Text>
              <View style={styles.dropdownWrap}>
                <Pressable
                  style={styles.dropdownBtn}
                  onPress={() => {
                    setTipoAberto(!tipoAberto);
                    setRecursoAberto(false);
                  }}
                >
                  <Text style={styles.dropdownBtnText}>{tipoEdicao}</Text>
                  <Text style={styles.dropdownArrow}>
                    {tipoAberto ? "▲" : "▼"}
                  </Text>
                </Pressable>

                {tipoAberto && (
                  <View style={styles.dropdownMenu}>
                    {["Sala", "Laboratório", "Equipamento"].map((tipo) => (
                      <Pressable
                        key={tipo}
                        style={styles.dropdownOption}
                        onPress={() => selecionarTipoEdicao(tipo)}
                      >
                        <Text style={styles.dropdownOptionText}>{tipo}</Text>
                      </Pressable>
                    ))}
                  </View>
                )}
              </View>

              {/* RECURSO DISPONÍVEL */}
              <Text style={styles.fieldLabel}>Recurso</Text>
              <View style={styles.dropdownWrap}>
                <Pressable
                  style={styles.dropdownBtn}
                  onPress={() => {
                    setRecursoAberto(!recursoAberto);
                    setTipoAberto(false);
                  }}
                >
                  <Text
                    style={[
                      styles.dropdownBtnText,
                      !recursoEdicao && styles.placeholderText
                    ]}
                    numberOfLines={1}
                  >
                    {carregandoRecursos
                      ? "Buscando disponíveis..."
                      : nomeRecursoSelecionado()}
                  </Text>
                  <Text style={styles.dropdownArrow}>
                    {recursoAberto ? "▲" : "▼"}
                  </Text>
                </Pressable>

                {recursoAberto && (
                  <View style={styles.dropdownMenu}>
                    <View style={styles.searchBox}>
                      <TextInput
                        style={styles.searchInput}
                        placeholder="Pesquisar nome ou local..."
                        placeholderTextColor="#888"
                        value={buscaRecurso}
                        onChangeText={setBuscaRecurso}
                      />
                    </View>

                    {carregandoRecursos ? (
                      <View style={styles.dropdownEmpty}>
                        <ActivityIndicator size="small" color="#007A33" />
                      </View>
                    ) : recursosFiltrados.length > 0 ? (
                      recursosFiltrados.map((rec) => (
                        <Pressable
                          key={rec.idRecurso}
                          style={styles.dropdownOption}
                          onPress={() => {
                            setRecursoEdicao(String(rec.idRecurso));
                            setRecursoAberto(false);
                          }}
                        >
                          <Text style={styles.dropdownOptionText}>
                            {rec.nome}{" "}
                            {rec.localizacao ? `(${rec.localizacao})` : ""}
                          </Text>
                        </Pressable>
                      ))
                    ) : (
                      <View style={styles.dropdownEmpty}>
                        <Text style={styles.dropdownEmptyText}>
                          Nenhum recurso disponível nesse horário.
                        </Text>
                      </View>
                    )}
                  </View>
                )}
              </View>

              {/* AÇÕES DO MODAL */}
              <Pressable
                style={[styles.saveBtn, salvandoEdicao && { opacity: 0.7 }]}
                onPress={salvarEdicao}
                disabled={salvandoEdicao}
              >
                <Text style={styles.saveText}>
                  {salvandoEdicao ? "Salvando..." : "Salvar alterações"}
                </Text>
              </Pressable>

              <Pressable onPress={fecharModalEdicao}>
                <Text style={styles.cancelModal}>Cancelar</Text>
              </Pressable>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ALERTA PERSONALIZADO */}
      <Modal
        visible={alerta.visivel}
        transparent
        animationType="fade"
        onRequestClose={fecharAlerta}
      >
        <View style={styles.alertOverlay}>
          <View style={styles.alertBox}>
            <Text
              style={[
                styles.alertTitle,
                alerta.tipo === "erro" && styles.alertTitleErro,
                alerta.tipo === "sucesso" && styles.alertTitleSucesso
              ]}
            >
              {alerta.titulo}
            </Text>

            <Text style={styles.alertMessage}>{alerta.mensagem}</Text>

            {alerta.tipo === "confirmacao" ? (
              <View style={styles.alertActions}>
                <Pressable
                  style={styles.alertNoButton}
                  onPress={() => {
                    fecharAlerta();
                    setAlertaIdReserva(null);
                  }}
                >
                  <Text style={styles.alertNoText}>Não</Text>
                </Pressable>

                <Pressable
                  style={styles.alertYesButton}
                  onPress={confirmarCancelamento}
                >
                  <Text style={styles.alertYesText}>Sim</Text>
                </Pressable>
              </View>
            ) : (
              <Pressable
                style={styles.alertOkButton}
                onPress={fecharAlerta}
              >
                <Text style={styles.alertOkText}>OK</Text>
              </Pressable>
            )}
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

  container: {
    flex: 1,
    backgroundColor: "#CCFCE4"
  },

  header: {
    height: 60,
    backgroundColor: "#FFFFFF",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 15,
    elevation: 3,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 2
  },

  backButton: {
    padding: 5,
    zIndex: 2
  },

  logo: {
    fontSize: 22,
    fontWeight: "900",
    letterSpacing: 1,
    color: "#007A33",
    textAlign: "center"
  },

  headerRightPlaceholder: {
    width: 38
  },

  backIcon: {
    width: 28,
    height: 28,
    resizeMode: "contain"
  },

  content: {
    flex: 1,
    paddingHorizontal: 18,
    paddingTop: 22
  },

  filterContainer: {
    marginBottom: 18
  },

  filterList: {
    paddingVertical: 3,
    gap: 8
  },

  filterButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#B8E7CC",
    borderRadius: 22,
    paddingHorizontal: 15,
    paddingVertical: 10,
    marginRight: 2
  },

  filterButtonActive: {
    backgroundColor: "#007A33",
    borderColor: "#007A33"
  },

  filterText: {
    color: "#007A33",
    fontWeight: "600",
    fontSize: 13
  },

  filterTextActive: {
    color: "#FFFFFF",
    fontWeight: "700"
  },

  filterCount: {
    marginLeft: 7,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "#CCFCE4",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 5
  },

  filterCountActive: {
    backgroundColor: "#FFFFFF"
  },

  filterCountText: {
    color: "#007A33",
    fontSize: 11,
    fontWeight: "bold"
  },

  filterCountTextActive: {
    color: "#007A33"
  },

  emptyContainer: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 24,
    marginTop: 12,
    alignItems: "center"
  },

  emptyTitle: {
    fontSize: 16,
    color: "#007A33",
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 7
  },

  emptyText: {
    textAlign: "center",
    color: "#66756B",
    fontSize: 14,
    lineHeight: 20
  },

  card: {
    backgroundColor: "#FFFFFF",
    padding: 17,
    borderRadius: 16,
    marginBottom: 13,
    borderLeftWidth: 5,
    elevation: 2,
    shadowColor: "#004D20",
    shadowOpacity: 0.08,
    shadowOffset: {
      width: 0,
      height: 2
    },
    shadowRadius: 5
  },

  cardTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    marginBottom: 10,
    gap: 8
  },

  categoryBadge: {
    backgroundColor: "#E8F8EF",
    borderRadius: 7,
    paddingHorizontal: 10,
    paddingVertical: 5
  },

  categoryBadgeText: {
    color: "#007A33",
    fontSize: 12,
    fontWeight: "700"
  },

  date: {
    fontWeight: "bold",
    color: "#1F3527",
    fontSize: 15
  },

  recursoNome: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#1F3527",
    marginBottom: 6
  },

  text: {
    marginBottom: 5,
    color: "#37483D",
    fontSize: 14
  },

  status: {
    fontWeight: "bold",
    marginTop: 2,
    marginBottom: 2,
    fontSize: 14
  },

  actions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 12,
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#E5F2E9"
  },

  actionText: {
    color: "#007A33",
    fontWeight: "bold",
    backgroundColor: "#E8F8EF",
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
    overflow: "hidden"
  },

  cancelText: {
    color: "#E53935",
    fontWeight: "bold",
    backgroundColor: "#FFF0F0",
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
    overflow: "hidden"
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.55)",
    justifyContent: "center",
    padding: 18
  },

  modalBox: {
    backgroundColor: "#CCFCE4",
    padding: 20,
    borderRadius: 18,
    maxHeight: "90%",
    borderWidth: 1,
    borderColor: "#A6E8C5"
  },

  modalTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#007A33",
    marginBottom: 14,
    textAlign: "center"
  },

  fieldLabel: {
    fontWeight: "bold",
    fontSize: 13,
    color: "#1F3527",
    marginBottom: 6,
    marginTop: 4
  },

  pickerField: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    paddingHorizontal: 14,
    minHeight: 46,
    justifyContent: "center",
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#CBEAD8"
  },

  pickerFieldText: {
    fontSize: 15,
    color: "#222"
  },

  placeholderText: {
    color: "#888"
  },

  webInputContainer: {
    width: "100%",
    marginBottom: 10
  },

  webInput: {
    padding: 11,
    borderRadius: 12,
    border: "1px solid #CBEAD8",
    backgroundColor: "#FFFFFF",
    boxSizing: "border-box",
    width: "100%",
    minHeight: 46,
    fontSize: 15,
    color: "#222"
  },

  horariosRow: {
    flexDirection: "row",
    gap: 10
  },

  horarioCol: {
    flex: 1,
    minWidth: 0
  },

  dropdownWrap: {
    marginBottom: 12
  },

  dropdownBtn: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#CBEAD8",
    minHeight: 48,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },

  dropdownBtnText: {
    fontSize: 15,
    color: "#222",
    flex: 1,
    marginRight: 8
  },

  dropdownArrow: {
    fontSize: 13,
    color: "#007A33",
    fontWeight: "bold"
  },

  dropdownMenu: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#CBEAD8",
    marginTop: 6,
    overflow: "hidden"
  },

  searchBox: {
    padding: 8,
    backgroundColor: "#F7FFFA",
    borderBottomWidth: 1,
    borderBottomColor: "#E6F2EB"
  },

  searchInput: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#CBEAD8",
    borderRadius: 8,
    paddingHorizontal: 10,
    height: 36,
    fontSize: 14,
    color: "#222"
  },

  dropdownOption: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F6F2"
  },

  dropdownOptionText: {
    fontSize: 14,
    color: "#222"
  },

  dropdownEmpty: {
    padding: 14,
    alignItems: "center"
  },

  dropdownEmptyText: {
    fontSize: 13,
    color: "#666",
    textAlign: "center"
  },

  saveBtn: {
    backgroundColor: "#007A33",
    padding: 14,
    borderRadius: 24,
    alignItems: "center",
    marginTop: 10
  },

  saveText: {
    color: "#FFFFFF",
    fontWeight: "bold",
    fontSize: 15
  },

  cancelModal: {
    marginTop: 12,
    marginBottom: 4,
    color: "#E53935",
    textAlign: "center",
    fontWeight: "bold",
    fontSize: 15
  },

  pickerModalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    padding: 24
  },

  pickerModalCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 20,
    alignItems: "center"
  },

  pickerModalTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#007A33",
    marginBottom: 10
  },

  pickerActions: {
    flexDirection: "row",
    gap: 12,
    marginTop: 15,
    width: "100%"
  },

  pickerCancelBtn: {
    flex: 1,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E53935",
    alignItems: "center"
  },

  pickerCancelText: {
    color: "#E53935",
    fontWeight: "bold",
    fontSize: 15
  },

  pickerConfirmBtn: {
    flex: 1,
    backgroundColor: "#007A33",
    padding: 12,
    borderRadius: 12,
    alignItems: "center"
  },

  pickerConfirmText: {
    color: "#FFFFFF",
    fontWeight: "bold",
    fontSize: 15
  },

  alertOverlay: {
    flex: 1,
    backgroundColor: "#00000088",
    justifyContent: "center",
    alignItems: "center",
    padding: 25
  },

  alertBox: {
    width: "100%",
    maxWidth: 400,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 24,
    elevation: 8
  },

  alertTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#007A33",
    marginBottom: 12,
    textAlign: "center"
  },

  alertTitleErro: {
    color: "#E53935"
  },

  alertTitleSucesso: {
    color: "#007A33"
  },

  alertMessage: {
    fontSize: 16,
    color: "#333333",
    textAlign: "center",
    lineHeight: 22,
    marginBottom: 22
  },

  alertActions: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 10
  },

  alertNoButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#E53935",
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: "center"
  },

  alertNoText: {
    color: "#E53935",
    fontWeight: "bold",
    fontSize: 15
  },

  alertYesButton: {
    flex: 1,
    backgroundColor: "#E53935",
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: "center"
  },

  alertYesText: {
    color: "#FFFFFF",
    fontWeight: "bold",
    fontSize: 15
  },

  alertOkButton: {
    backgroundColor: "#007A33",
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: "center"
  },

  alertOkText: {
    color: "#FFFFFF",
    fontWeight: "bold",
    fontSize: 15
  }
});