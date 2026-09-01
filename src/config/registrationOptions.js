export const MUNICIPALITY_OPTIONS = [
  "Acatlán",
  "Acaxochitlán",
  "Actopan",
  "Agua Blanca de Iturbide",
  "Ajacuba",
  "Alfajayucan",
  "Almoloya",
  "Apan",
  "Atitalaquia",
  "Atlapexco",
  "Atotonilco de Tula",
  "Atotonilco el Grande",
  "Calnali",
  "Cardonal",
  "Chapantongo",
  "Chapulhuacán",
  "Chilcuautla",
  "Cuautepec de Hinojosa",
  "El Arenal",
  "Eloxochitlán",
  "Emiliano Zapata",
  "Epazoyucan",
  "Francisco I. Madero",
  "Huasca de Ocampo",
  "Huautla",
  "Huazalingo",
  "Huehuetla",
  "Huejutla de Reyes",
  "Huichapan",
  "Ixmiquilpan",
  "Jacala de Ledezma",
  "Jaltocán",
  "Juárez Hidalgo",
  "La Misión",
  "Lolotla",
  "Metepec",
  "Metztitlán",
  "Mineral de la Reforma",
  "Mineral del Chico",
  "Mineral del Monte",
  "Mixquiahuala de Juárez",
  "Molango de Escamilla",
  "Nicolás Flores",
  "Nopala de Villagrán",
  "Omitlán de Juárez",
  "Pachuca de Soto",
  "Pacula",
  "Pisaflores",
  "Progreso de Obregón",
  "San Agustín Metzquititlán",
  "San Agustín Tlaxiaca",
  "San Bartolo Tutotepec",
  "San Felipe Orizatlán",
  "San Salvador",
  "Santiago de Anaya",
  "Santiago Tulantepec de Lugo Guerrero",
  "Singuilucan",
  "Tasquillo",
  "Tecozautla",
  "Tenango de Doria",
  "Tepeapulco",
  "Tepehuacán de Guerrero",
  "Tepeji del Río de Ocampo",
  "Tepetitlán",
  "Tetepango",
  "Tezontepec de Aldama",
  "Tianguistengo",
  "Tizayuca",
  "Tlahuelilpan",
  "Tlahuiltepa",
  "Tlanalapa",
  "Tlanchinol",
  "Tlaxcoapan",
  "Tolcayuca",
  "Tula de Allende",
  "Tulancingo de Bravo",
  "Villa de Tezontepec",
  "Xochiatipan",
  "Xochicoatlán",
  "Yahualica",
  "Zacualtipán de Ángeles",
  "Zapotlán de Juárez",
  "Zempoala",
  "Zimapán"
];

export const MUNICIPALITY_GROUPS = [
  {
    label: "Municipios de Hidalgo",
    options: MUNICIPALITY_OPTIONS.map((label) => ({ value: label, label }))
  },
  {
    label: "Otras opciones",
    options: [
      { value: "otro-municipio-mexico", label: "Otro municipio de México" },
      { value: "otra-entidad-mexico", label: "Otra entidad federativa de México" },
      { value: "otro-pais", label: "Otro país" },
      { value: "prefiero-no-responder", label: "Prefiero no responder" }
    ]
  }
];

export const OCCUPATION_GROUPS = [
  {
    label: "Educación, ciencia y tecnología",
    options: ["Estudiante", "Docencia", "Investigación", "Personal académico", "Ciencia y tecnología"]
  },
  {
    label: "Gobierno y administración pública",
    options: ["Servidor/a público/a", "Planeación y desarrollo territorial", "Administración pública", "Legislación y asuntos jurídicos", "Seguridad y protección civil"]
  },
  {
    label: "Profesiones y sector privado",
    options: ["Profesional independiente", "Empresa o sector privado", "Arquitectura e ingeniería", "Construcción", "Finanzas y administración", "Comercio y servicios"]
  },
  {
    label: "Territorio, campo y ambiente",
    options: ["Agricultura, ganadería o pesca", "Desarrollo rural", "Medio ambiente", "Urbanismo y territorio", "Recursos naturales"]
  },
  {
    label: "Salud, cuidados y comunidad",
    options: ["Salud", "Trabajo social", "Cuidados y trabajo no remunerado", "Organización comunitaria", "Organización de la sociedad civil"]
  },
  {
    label: "Cultura, comunicación y otros",
    options: ["Cultura y artes", "Comunicación y medios", "Turismo", "Persona jubilada o pensionada", "Búsqueda de empleo", "Otra ocupación", "Prefiero no responder"]
  }
];
