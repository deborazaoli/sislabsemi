const express = require("express");
const router = express.Router();
const db = require("../db");

const gerarIdUsuario = () => {

  return new Promise((resolve, reject) => {

    const sql = `
      SELECT idUsuario
      FROM usuario
      WHERE idUsuario LIKE 'U%'
      ORDER BY CAST(SUBSTRING(idUsuario, 2) AS UNSIGNED) DESC
      LIMIT 1
    `;

    db.query(sql, (err, results) => {

      if (err) {
        reject(err);
        return;
      }

      if (results.length === 0) {
        resolve("U001");
        return;
      }

      const ultimoId = results[0].idUsuario;

      const numero = parseInt(
        ultimoId.substring(1),
        10
      );

      const novoNumero = numero + 1;

      const novoId =
        "U" +
        String(novoNumero).padStart(3, "0");

      resolve(novoId);

    });

  });

};

router.post("/cadastro", async (req, res) => {

  try {

    let {
      nome,
      matricula,
      email,
      senha
    } = req.body;

    if (
      !nome ||
      !matricula ||
      !email ||
      !senha
    ) {

      return res.status(400).json({
        message: "Preencha todos os campos."
      });

    }


    nome = nome.trim();

    matricula = matricula
      .trim()
      .toUpperCase();

    email = email
      .trim()
      .toLowerCase();


    const formatoMatricula =
      /^\d{5}[A-Z]{3}-[A-Z]{2}\d{4}$/;


    if (!formatoMatricula.test(matricula)) {

      return res.status(400).json({
        message:
          "Matrícula inválida. Use o formato 20241TDS-JG0165."
      });

    }


    if (!email.includes("@")) {

      return res.status(400).json({
        message:
          "Informe um email válido contendo '@'."
      });

    }

    if (senha.length < 6) {

      return res.status(400).json({
        message:
          "A senha deve ter no mínimo 6 caracteres."
      });

    }


    const verificarEmail = `
      SELECT idUsuario
      FROM usuario
      WHERE email = ?
      LIMIT 1
    `;

    const emailExistente =
      await new Promise((resolve, reject) => {

        db.query(
          verificarEmail,
          [email],
          (err, results) => {

            if (err) {
              reject(err);
              return;
            }

            resolve(results);

          }
        );

      });


    if (emailExistente.length > 0) {

      return res.status(400).json({
        message:
          "Este email já está cadastrado."
      });

    }

    const verificarMatricula = `
      SELECT idUsuario
      FROM usuario
      WHERE matricula = ?
      LIMIT 1
    `;

    const matriculaExistente =
      await new Promise((resolve, reject) => {

        db.query(
          verificarMatricula,
          [matricula],
          (err, results) => {

            if (err) {
              reject(err);
              return;
            }

            resolve(results);

          }
        );

      });


    if (matriculaExistente.length > 0) {

      return res.status(400).json({
        message:
          "Esta matrícula já está cadastrada."
      });

    }


    // GERAR ID
    const idUsuario =
      await gerarIdUsuario();


    const sql = `
      INSERT INTO usuario
      (
        idUsuario,
        nome,
        matricula,
        email,
        senha,
        tipoUsuario
      )
      VALUES (?, ?, ?, ?, ?, 'usuario')
    `;


    db.query(
      sql,
      [
        idUsuario,
        nome,
        matricula,
        email,
        senha
      ],
      (err) => {

        if (err) {

          console.log(
            "Erro ao cadastrar usuário:",
            err
          );

          return res.status(500).json({
            message:
              "Erro ao realizar cadastro."
          });

        }


        return res.status(201).json({

          message:
            "Cadastro realizado com sucesso.",

          usuario: {
            idUsuario,
            nome,
            matricula,
            email,
            tipoUsuario: "usuario",
            foto: null
          }

        });

      }
    );


  } catch (error) {

    console.log(
      "Erro na rota de cadastro:",
      error
    );

    return res.status(500).json({
      message:
        "Erro interno do servidor."
    });

  }

});

router.put("/:id", (req, res) => {
  const { nome, matricula } = req.body;
  const idUsuario = req.params.id;

  if (!nome) {
    return res.status(400).json({
      message: "O nome é obrigatório."
    });
  }

  const sql = `
    UPDATE usuario 
    SET nome = ?, matricula = ? 
    WHERE idUsuario = ?
  `;

  db.query(sql, [nome, matricula || null, idUsuario], (err, result) => {
    if (err) {
      console.log("Erro ao atualizar usuário:", err);
      return res.status(500).json({
        message: "Erro ao atualizar os dados no servidor."
      });
    }

    if (result.affectedRows === 0) {
      return res.status(404).json({
        message: "Usuário não encontrado."
      });
    }

    res.json({
      ok: true,
      message: "Dados atualizados com sucesso!"
    });
  });
});

// ALTERAR SENHA DO USUÁRIO
router.put("/senha/:id", (req, res) => {
  const { senhaAtual, novaSenha } = req.body;
  const idUsuario = req.params.id;

  if (!senhaAtual || !novaSenha) {
    return res.status(400).json({ message: "Informe a senha atual e a nova senha." });
  }

  const sqlBusca = "SELECT senha FROM usuario WHERE idUsuario = ?";
  db.query(sqlBusca, [idUsuario], (err, results) => {
    if (err || results.length === 0) {
      return res.status(404).json({ message: "Usuário não encontrado." });
    }

    const usuario = results[0];

    // Valida se a senha atual confere
    if (usuario.senha !== senhaAtual) {
      return res.status(401).json({ message: "A senha atual está incorreta." });
    }

    const sqlUpdate = "UPDATE usuario SET senha = ? WHERE idUsuario = ?";
    db.query(sqlUpdate, [novaSenha, idUsuario], (errUpdate) => {
      if (errUpdate) {
        console.log("Erro ao atualizar senha:", errUpdate);
        return res.status(500).json({ message: "Erro ao atualizar a senha no servidor." });
      }

      res.json({ ok: true, message: "Senha alterada com sucesso!" });
    });
  });
});

// ATUALIZAR FOTO DE PERFIL
router.put("/foto/:id", (req, res) => {
  const { foto } = req.body;
  const idUsuario = req.params.id;

  const sql = "UPDATE usuario SET foto = ? WHERE idUsuario = ?";
  db.query(sql, [foto || null, idUsuario], (err, result) => {
    if (err) {
      console.log("Erro ao atualizar foto:", err);
      return res.status(500).json({ message: "Erro ao atualizar foto de perfil." });
    }

    res.json({ ok: true, message: "Foto atualizada com sucesso!" });
  });
});


// LOGIN DE USUÁRIO
router.post("/login", (req, res) => {

  const {
    email,
    senha
  } = req.body;


  if (!email || !senha) {

    return res.status(400).json({
      message:
        "Informe email e senha."
    });

  }

  // BUSCAR USUÁRIO

  const sql = `
    SELECT
      idUsuario,
      nome,
      matricula,
      email,
      senha,
      tipoUsuario,
      foto
    FROM usuario
    WHERE email = ?
    LIMIT 1
  `;


  db.query(
    sql,
    [email.trim().toLowerCase()],
    (err, results) => {

      if (err) {

        console.log(
          "Erro no login:",
          err
        );

        return res.status(500).json({
          message:
            "Erro ao realizar login."
        });

      }


      // USUÁRIO NÃO ENCONTRADO

      if (results.length === 0) {

        return res.status(401).json({
          message:
            "Email ou senha incorretos."
        });

      }


      const usuario = results[0];
      if (usuario.senha !== senha) {

        return res.status(401).json({
          message:
            "Email ou senha incorretos."
        });

      }

      if (
        usuario.tipoUsuario ===
        "administrador"
      ) {

        return res.status(403).json({
          message:
            "Administradores devem utilizar o login administrativo."
        });

      }

      return res.status(200).json({

        message:
          "Login realizado com sucesso.",

        usuario: {

          idUsuario:
            usuario.idUsuario,

          nome:
            usuario.nome,

          matricula:
            usuario.matricula,

          email:
            usuario.email,

          tipoUsuario:
            usuario.tipoUsuario,

          foto:
            usuario.foto || null

        }

      });

    }
  );

});


module.exports = router;