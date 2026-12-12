import type { Translation } from '../translate';
import type { Messages } from './en';

/** Spanish wording. Informal "tú", like the English voice. */
export const es: Translation<Messages> = {
  site: {
    homeLabel: 'PDFPip, inicio',
    github: 'Código fuente en GitHub (se abre en una pestaña nueva)',
    findTool: 'Buscar herramienta',
    searchTools: 'Buscar herramientas',
    nav: 'Principal',
    tools: 'Herramientas',
    skip: 'Ir al contenido',
  },
  theme: {
    toLight: 'Cambiar al tema claro',
    toDark: 'Cambiar al tema oscuro',
  },
  sound: {
    label: 'Efectos de sonido',
    on: 'Efectos de sonido activados',
    off: 'Efectos de sonido desactivados',
  },
  language: {
    button: 'Idioma: {name}',
    menu: 'Elige un idioma',
    note: 'Las pantallas de las herramientas aún se están traduciendo.',
  },
  footer: {
    line: 'Tus archivos son tuyos. Nunca los vemos.',
    promise: 'Nuestra promesa',
    promises: {
      device: 'Se queda en tu dispositivo',
      tracking: 'Sin rastreo',
      accounts: 'Sin cuentas',
    },
    allTools: 'Todas las herramientas',
    source: 'Código en GitHub',
    license: 'Licencia MIT',
  },
  pages: {
    privacy: 'Privacidad',
    faq: 'Preguntas',
    about: 'Acerca de',
    notFound: 'Página no encontrada',
    lab: 'Laboratorio de Pip',
    siteNav: 'Sobre este sitio',
  },
  home: {
    titleStart: 'Todas las herramientas de PDF e imagen que necesitas,',
    titleEnd: 'en tu navegador.',
    intro:
      'Une, divide, comprime, firma y convierte. Tus archivos se procesan en tu dispositivo y nunca se envían a un servidor.',
    showCheck: '¿Cómo lo compruebo?',
    hideCheck: 'Ocultar la comprobación',
    allTools: 'Todas las herramientas',
    tipStart: 'Consejo:',
    tipDrop: 'suelta un archivo arriba',
    tipChoose: 'elige un archivo arriba',
    tipEnd: 'y te sugerimos la herramienta adecuada.',
  },
  browser: {
    all: 'Todas',
    pdf: 'PDF',
    image: 'Imagen',
    toolType: 'Tipo de herramienta',
    count: { one: '{count} herramienta', other: '{count} herramientas' },
    showing: 'Mostrando {shown} de {total} herramientas',
    matching: 'Herramientas que coinciden con {query}',
    jump: 'Ir a una sección',
    search: 'Buscar herramientas',
    clearSearch: 'Borrar búsqueda',
    noneOfType: {
      pdf: 'Ninguna herramienta de PDF se llama «{query}»',
      image: 'Ninguna herramienta de imagen se llama «{query}»',
    },
    otherMatches: {
      pdf: {
        one: 'Coincide 1 herramienta de PDF.',
        other: 'Coinciden {count} herramientas de PDF.',
      },
      image: {
        one: 'Coincide 1 herramienta de imagen.',
        other: 'Coinciden {count} herramientas de imagen.',
      },
    },
    showOther: {
      pdf: 'Ver herramientas de PDF',
      image: 'Ver herramientas de imagen',
    },
    noneCalled: 'Aún no hay ninguna herramienta llamada «{query}»',
    noneHere: 'Aún no hay herramientas aquí',
    tryShorter:
      'Prueba con una palabra más corta, como «pdf» o «foto», o mira todas las herramientas.',
    showAll: 'Ver todas las herramientas',
    recent: 'Abiertas hace poco',
    clearRecent: 'Borrar las herramientas abiertas hace poco',
    clear: 'Borrar',
    newBadge: 'Nueva',
  },
  promises: {
    label: 'Qué pasa con tus archivos',
    tab: {
      title: 'Funciona en esta pestaña',
      body: 'Tu navegador lee y edita el archivo. Nunca se envía a un servidor.',
    },
    signup: {
      title: 'Sin registro',
      body: 'Abre una herramienta y suelta un archivo. No hay cuenta que crear.',
    },
    kept: {
      title: 'No guardamos nada',
      body: 'Cierra la pestaña y tus archivos desaparecen. Sin historial, sin copias.',
    },
  },
  hero: {
    ask: '¿Qué hacemos con esto?',
    pickAnother: 'Elegir otro',
    pdfs: { one: '{count} PDF', other: '{count} PDF' },
    images: { one: '{count} imagen', other: '{count} imágenes' },
    both: '{pdfs} y {images}',
    total: '{files}, {size} en total',
    shared: 'Compartido desde otra app',
    opened: 'Abierto con PDFPip',
    drop: 'Suelta un archivo para empezar',
    choose: 'Elige un archivo para empezar',
    dropOrChoose: 'Suelta un archivo para empezar o elige uno',
    letGo: 'Suéltalo',
    hint: 'Un PDF o una foto.',
    browse: 'Buscar en tus archivos',
    cantOpenType: 'Los archivos {type} aún no se pueden abrir.',
    cantOpenOne: 'Este archivo aún no se puede abrir.',
    cantOpenMany: 'Estos archivos aún no se pueden abrir.',
    tryInstead: 'Prueba con un PDF o una foto JPG, PNG, HEIC o WebP.',
  },
  pageDrop: {
    hint: 'Suelta {what} en una tarjeta que brilla, o en cualquier sitio para ver todas las opciones',
    cantOpen: 'Ese archivo aún no se puede abrir. Prueba con un PDF o una foto.',
    pdfs: { one: 'el PDF', other: 'los {count} PDF' },
    photos: { one: 'la foto', other: 'las {count} fotos' },
    files: { one: 'tu archivo', other: 'tus {count} archivos' },
  },
  palette: {
    label: 'Buscar herramientas y acciones',
    placeholder: '¿Qué quieres hacer?',
    results: 'Resultados',
    count: { one: '{count} resultado', other: '{count} resultados' },
    groups: {
      recent: 'Abiertas hace poco',
      tools: 'Herramientas',
      actions: 'Acciones',
      pages: 'Páginas',
    },
    building: 'En construcción ahora mismo',
    none: 'Todavía no hay nada llamado “{query}”',
    noneTip: 'Prueba con “pdf”, “foto” o “pasaporte”.',
    move: 'para moverte',
    open: 'para abrir',
    close: 'para cerrar',
    themeDetail: 'Cambia el aspecto del sitio. Recuerda lo que elijas.',
    soundOn: 'Activar los efectos de sonido',
    soundOff: 'Desactivar los efectos de sonido',
    soundDetail: 'Suaves sonidos de papel cuando los archivos llegan, se van y terminan.',
    shortcuts: 'Atajos de teclado',
    shortcutsDetail: 'Todas las teclas que hacen algo en este sitio.',
    home: 'Ir a todas las herramientas',
    homeDetail: 'La página de inicio con todas las herramientas.',
    install: 'Instalar la app',
    installIos: 'Añadir a pantalla de inicio',
    installDetail: 'Su propia ventana, funciona sin conexión.',
    installed: 'Añadida a tus apps',
    installedDetail: 'Se abre en su propia ventana y funciona sin conexión.',
    privacyDetail: 'Cómo tus archivos se quedan en tu dispositivo, con una prueba en vivo.',
    faqDetail: 'Respuestas sobre privacidad, límites de archivos y uso sin conexión.',
    aboutDetail: 'Quién hace PDFPip, conoce a Pip, créditos de código abierto.',
  },
  shelves: {
    pages: {
      name: 'Ordenar páginas',
      line: 'Junta páginas, sepáralas y gíralas.',
    },
    edit: {
      name: 'Editar y firmar',
      line: 'Añade números, marcas y firmas, u oculta lo que debe ser privado.',
    },
    convert: { name: 'Convertir y extraer', line: 'Pasa de PDF a fotos y texto, y al revés.' },
    shrink: {
      name: 'Reducir y limpiar',
      line: 'Archivos más ligeros, del tamaño justo y sin ubicación oculta.',
    },
    make: {
      name: 'Crear algo nuevo',
      line: 'Collages, iconos, GIF, paletas y códigos QR a partir de tus fotos.',
    },
  },
  tools: {
    merge: {
      name: 'Unir PDF',
      blurb: 'Junta varios PDF en un solo archivo, en el orden que elijas.',
    },
    split: { name: 'Dividir PDF', blurb: 'Saca rangos de páginas o páginas sueltas a PDF nuevos.' },
    rotate: {
      name: 'Girar páginas',
      blurb: 'Endereza las páginas torcidas y quita las que no necesitas.',
    },
    organize: {
      name: 'Organizar PDF',
      blurb: 'Mueve, copia y quita páginas, añade páginas en blanco y mezcla varios PDF.',
    },
    'page-numbers': {
      name: 'Numerar páginas',
      blurb: 'Numera cada página en la esquina que quieras, con tu estilo y tu número inicial.',
    },
    watermark: {
      name: 'Marca de agua en PDF',
      blurb: 'Pon texto o tu logo sobre cada página, suave o intenso, recto o inclinado.',
    },
    'pdf-to-images': {
      name: 'PDF a imágenes',
      blurb: 'Guarda todas las páginas, o solo las que elijas, como PNG o JPG nítidos.',
    },
    'extract-images': {
      name: 'Extraer imágenes',
      blurb: 'Saca las fotos e imágenes de un PDF con la calidad con la que se guardaron.',
    },
    'edit-metadata': {
      name: 'Editar metadatos del PDF',
      blurb: 'Cambia el título, el autor y las palabras clave de un PDF, o bórralos todos.',
    },
    'fill-form': {
      name: 'Rellenar formulario PDF',
      blurb: 'Escribe en un formulario PDF, marca sus casillas y fíjalo.',
    },
    redact: {
      name: 'Censurar PDF',
      blurb: 'Tacha nombres y números para que se borren de verdad, no solo se tapen.',
    },
    'images-to-pdf': {
      name: 'Imágenes a PDF',
      blurb: 'Convierte fotos y escaneos en un solo PDF ordenado.',
    },
    sign: {
      name: 'Firmar PDF',
      blurb: 'Dibuja o escribe tu firma y colócala en cualquier página.',
    },
    'compress-pdf': {
      name: 'Comprimir PDF',
      blurb: 'Reduce un PDF para que quepa en un correo o un formulario web.',
    },
    'compress-image': {
      name: 'Comprimir imagen',
      blurb: 'Haz tus fotos más ligeras sin perder nitidez.',
    },
    convert: { name: 'Convertir imagen', blurb: 'Cambia entre HEIC, PNG, WebP y JPG.' },
    resize: {
      name: 'Redimensionar y recortar',
      blurb: 'Ajusta fotos al tamaño de pasaporte, perfil o portada.',
    },
    exif: {
      name: 'Quitar EXIF',
      blurb: 'Mira y borra la ubicación y los datos de cámara ocultos en una foto.',
    },
    'image-watermark': {
      name: 'Marca de agua en imagen',
      blurb: 'Pon tu nombre o tu logo en un montón de fotos a la vez.',
    },
    collage: {
      name: 'Crear collage',
      blurb: 'Coloca hasta 12 fotos en una página y guárdala como imagen.',
    },
    screenshot: {
      name: 'Embellecer capturas',
      blurb: 'Pon una captura en un marco de navegador o de móvil sobre un fondo de color.',
    },
    palette: {
      name: 'Paleta de colores',
      blurb: 'Encuentra los colores principales de una foto y cópialos en hex, CSS o Tailwind.',
    },
    favicon: {
      name: 'Crear favicon',
      blurb:
        'Convierte un logo en favicon e iconos de app de todos los tamaños, con el manifiesto.',
    },
    'images-to-gif': {
      name: 'Imágenes a GIF',
      blurb: 'Convierte fotos en un GIF animado, con la velocidad y la repetición que elijas.',
    },
    'image-to-text': {
      name: 'Imagen a texto',
      blurb: 'Lee las palabras de fotos y capturas para que puedas copiarlas.',
    },
    'qr-code': {
      name: 'Crear código QR',
      blurb: 'Convierte un enlace, un texto o tu wifi en un código que cualquiera puede escanear.',
    },
  },
};
