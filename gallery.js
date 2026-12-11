(async function () {
  const gallery = document.getElementById("gallery");
  const token = window.GALLERY_CONFIG && window.GALLERY_CONFIG.token;
  if (!token || token.startsWith("REEMPLAZA_")) {
    gallery.innerHTML = '<p class="loading">La galería aún necesita configuración. Consulta el archivo README.</p>';
    return;
  }
  try {
    const response = await fetch(`/api/photos?token=${encodeURIComponent(token)}`);
    if (!response.ok) throw new Error("No disponible");
    const photos = await response.json();
    if (!photos.length) {
      gallery.innerHTML = '<p class="loading">Pronto encontrarán aquí sus fotografías. El fotógrafo debe añadirlas en la carpeta <b>fotos</b>.</p>';
      return;
    }
    gallery.innerHTML = "";
    photos.forEach((photo, index) => {
      const card = document.createElement("button");
      card.className = "photo";
      card.type = "button";
      card.setAttribute("aria-label", `Abrir fotografía ${index + 1}`);
      const img = document.createElement("img");
      img.src = photo.url;
      img.alt = `Hector y Mariela — fotografía ${index + 1}`;
      img.loading = "lazy";
      card.appendChild(img);
      card.addEventListener("click", () => openPhoto(index));
      gallery.appendChild(card);
    });
    let current = 0;
    const lightbox = document.getElementById("lightbox");
    const large = document.getElementById("lightbox-image");
    const download = document.getElementById("lightbox-download");
    function openPhoto(index) {
      current = (index + photos.length) % photos.length;
      large.src = photos[current].url;
      download.href = `/download/${encodeURIComponent(photos[current].name)}?token=${encodeURIComponent(token)}`;
      lightbox.classList.add("visible");
      lightbox.setAttribute("aria-hidden", "false");
    }
    function close() {
      lightbox.classList.remove("visible");
      lightbox.setAttribute("aria-hidden", "true");
      large.src = "";
    }
    document.querySelector(".close").addEventListener("click", close);
    document.querySelector(".prev").addEventListener("click", () => openPhoto(current - 1));
    document.querySelector(".next").addEventListener("click", () => openPhoto(current + 1));
    lightbox.addEventListener("click", e => { if (e.target === lightbox) close(); });
    document.addEventListener("keydown", e => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowLeft") openPhoto(current - 1);
      if (e.key === "ArrowRight") openPhoto(current + 1);
    });
  } catch {
    gallery.innerHTML = '<p class="loading">No fue posible cargar la galería. Verifica el enlace privado.</p>';
  }
})();