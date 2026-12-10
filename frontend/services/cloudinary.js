const CLOUD_NAME = "yzlw9apf";
const UPLOAD_PRESET = "sislab_perfil_unsigned";

export async function uploadImagemCloudinary(asset) {
  if (!asset?.uri) {
    throw new Error("Nenhuma imagem selecionada.");
  }

  const nomeArquivo = asset.fileName || `foto_${Date.now()}.jpg`;

  // Converte a URI local em Blob para o FormData do React Native aceitar sem erro
  const arquivoResponse = await fetch(asset.uri);
  const blob = await arquivoResponse.blob();

  const formData = new FormData();
  formData.append("file", blob, nomeArquivo);
  formData.append("upload_preset", UPLOAD_PRESET);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`,
    {
      method: "POST",
      body: formData,
    }
  );

  const data = await response.json();

  if (!response.ok || !data.secure_url) {
    throw new Error(
      data?.error?.message || "Erro ao enviar imagem para o Cloudinary."
    );
  }

  return data.secure_url;
}