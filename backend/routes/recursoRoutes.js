const express = require("express");
const router = express.Router();
const db = require("../db");

function converterTipo(tipo) {
  const tipos = {
    sala: "Sala",
    laboratorio: "Laboratório",
    equipamento: "Equipamento",

    Sala: "Sala",
    Laboratório: "Laboratório",
    Equipamento: "Equipamento"
  };

  return tipos[tipo] || null;
}


router.get("/tipos", (req, res) => {
  db.query(
    "SELECT DISTINCT tipoRecurso FROM recurso",
    (err, resultado) => {
      if (err) {
        console.log(err);

        return res.status(500).json({
          message: "Erro ao buscar tipos de recursos."
        });
      }

      res.json(resultado);
    }
  );
});

router.get("/disponiveis", (req, res) => {
  const {
    tipo,
    data,
    horaRetirada,
    horaDevolucao
  } = req.query;

  if (
    !tipo ||
    !data ||
    !horaRetirada ||
    !horaDevolucao
  ) {
    return res.status(400).json({
      message:
        "Informe o tipo, a data, a hora de retirada e a hora de devolução."
    });
  }

  const tipoBanco = converterTipo(tipo);

  if (!tipoBanco) {
    return res.status(400).json({
      message: "Tipo de recurso inválido."
    });
  }

  const sql = `
    SELECT
      recurso.*
    FROM recurso
    WHERE
      recurso.tipoRecurso = ?
      AND recurso.statusRecurso = 'disponivel'
      AND recurso.idRecurso NOT IN (
        SELECT reserva.idRecurso
        FROM reserva
        WHERE
          reserva.reservaData = ?
          AND reserva.statusReserva = 'ativa'
          AND (
            ? < reserva.horaDevolucao
            AND ? > reserva.horaRetirada
          )
      )
    ORDER BY recurso.nome
  `;

  db.query(
    sql,
    [
      tipoBanco,
      data,
      horaRetirada,
      horaDevolucao
    ],
    (err, resultado) => {
      if (err) {
        console.log(
          "Erro ao buscar recursos disponíveis:",
          err
        );

        return res.status(500).json({
          message:
            "Erro ao verificar a disponibilidade dos recursos."
        });
      }

      res.json(resultado);
    }
  );
});

// TODOS OS RECURSOS
router.get("/", (req, res) => {
  const { tipo } = req.query;

  let sql = "SELECT * FROM recurso";
  const params = [];

  if (tipo) {
    const tipoBanco = converterTipo(tipo);

    if (!tipoBanco) {
      return res.status(400).json({
        message: "Tipo de recurso inválido."
      });
    }

    sql += " WHERE tipoRecurso = ?";
    params.push(tipoBanco);
  }

  db.query(sql, params, (err, resultado) => {
    if (err) {
      console.log(err);

      return res.status(500).json({
        message: "Erro ao buscar recursos."
      });
    }

    res.json(resultado);
  });
});

// CADASTRAR RECURSO
router.post("/", (req, res) => {
  const {
    nome,
    tipoRecurso,
    capacidadePessoas,
    localizacao,
    observacao,
    codigoSeguranca,
    codigoValidade
  } = req.body;

  if (!nome || !tipoRecurso) {
    return res.status(400).json({
      message:
        "Nome e tipo do recurso são obrigatórios."
    });
  }

  const tipoBanco = converterTipo(tipoRecurso);

  if (!tipoBanco) {
    return res.status(400).json({
      message: "Tipo de recurso inválido."
    });
  }

  const idRecurso =
    "R" + Date.now().toString().slice(-6);

  const sql = `
    INSERT INTO recurso
    (
      idRecurso,
      nome,
      tipoRecurso,
      capacidadePessoas,
      localizacao,
      observacao,
      codigoSeguranca,
      codigoValidade,
      statusRecurso
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'disponivel')
  `;

  db.query(
    sql,
    [
      idRecurso,
      nome,
      tipoBanco,
      capacidadePessoas || null,
      localizacao || null,
      observacao || null,
      codigoSeguranca || null,
      codigoValidade || null
    ],
    (err) => {
      if (err) {
        console.log(
          "ERRO SQL COMPLETO:",
          err
        );

        return res.status(500).json({
          message:
            "Erro ao cadastrar recurso.",
          erro: err.message
        });
      }

      res.status(201).json({
        ok: true,
        message:
          "Recurso cadastrado com sucesso!",
        idRecurso
      });
    }
  );
});

// EXCLUIR RECURSO
router.delete("/:id", (req, res) => {
  db.query(
    "DELETE FROM recurso WHERE idRecurso = ?",
    [req.params.id],
    (err) => {
      if (err) {
        console.log(err);

        return res.status(500).json({
          message:
            "Erro ao excluir recurso."
        });
      }

      res.json({
        ok: true,
        message:
          "Recurso excluído com sucesso!"
      });
    }
  );
});


// EDITAR RECURSO
router.put("/:id", (req, res) => {
  const {
    nome,
    capacidadePessoas,
    localizacao,
    observacao,
    codigoSeguranca,
    codigoValidade
  } = req.body;

  const sql = `
    UPDATE recurso
    SET
      nome = ?,
      capacidadePessoas = ?,
      localizacao = ?,
      observacao = ?,
      codigoSeguranca = ?,
      codigoValidade = ?
    WHERE idRecurso = ?
  `;

  db.query(
    sql,
    [
      nome,
      capacidadePessoas || null,
      localizacao || null,
      observacao || null,
      codigoSeguranca || null,
      codigoValidade || null,
      req.params.id
    ],
    (err) => {
      if (err) {
        console.log(err);

        return res.status(500).json({
          message:
            "Erro ao atualizar recurso."
        });
      }

      res.json({
        ok: true,
        message:
          "Recurso atualizado com sucesso!"
      });
    }
  );
});

// ATUALIZAR STATUS DO RECURSO (disponivel / manutencao / indisponivel)
router.put("/:id/status", (req, res) => {
  const { statusRecurso } = req.body;
  const permitidos = ["disponivel", "manutencao", "indisponivel"];

  if (!permitidos.includes(statusRecurso)) {
    return res.status(400).json({
      message: "Status de recurso inválido."
    });
  }

  db.query(
    "UPDATE recurso SET statusRecurso = ? WHERE idRecurso = ?",
    [statusRecurso, req.params.id],
    (err, resultado) => {
      if (err) {
        console.log("Erro ao atualizar status do recurso:", err);
        return res.status(500).json({
          message: "Erro ao atualizar status do recurso."
        });
      }

      if (resultado.affectedRows === 0) {
        return res.status(404).json({
          message: "Recurso não encontrado."
        });
      }

      res.json({
        ok: true,
        message: "Status do recurso atualizado com sucesso!",
        statusRecurso
      });
    }
  );
});

module.exports = router;