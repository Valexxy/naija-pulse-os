export type GeopoliticalZone =
  | "North-West"
  | "North-East"
  | "North-Central"
  | "South-West"
  | "South-East"
  | "South-South";

export interface StateTourIntel {
  id: string;
  state: string;
  capital: string;
  zone: GeopoliticalZone;
  tagline: string;
  richIn: {
    crafts: string[];
    commerceAndAgro: string[];
    minerals: string[];
  };
  heritageLandmarks: string[];
  signatureDishes: string[];
  visitorTip: string;
  wikiPhotoTitles: string[];
  audioNarrationScript: string;
}

const RAW_STATES: Array<
  Omit<StateTourIntel, "id" | "audioNarrationScript">
> = [
  {
    state: "Kano",
    capital: "Kano",
    zone: "North-West",
    tagline: "Centre of Commerce",
    richIn: {
      crafts: ["Kofar Mata indigo dyeing", "Leather tanning", "Calabash carving"],
      commerceAndAgro: ["Dawanau grain hub", "Groundnuts", "Onions & tomatoes"],
      minerals: ["Silica sand", "Pyrochlore", "Gemstones"],
    },
    heritageLandmarks: ["Ancient Kano City Walls", "Kofar Mata Dye Pits", "Gidan Makama Museum"],
    signatureDishes: ["Fura da Nono", "Dambu Nama", "Tuwo da Miyan Kuka"],
    visitorTip: "Greet elders warmly (Ina kwana / Sannu); visit Kurmi Market early morning before peak heat.",
    wikiPhotoTitles: ["Ancient_Kano_City_Walls", "Kofar_Mata", "Kano_State"],
  },
  {
    state: "Lagos",
    capital: "Ikeja",
    zone: "South-West",
    tagline: "Centre of Excellence",
    richIn: {
      crafts: ["Bead making", "Contemporary fashion & textiles", "Cane weaving"],
      commerceAndAgro: ["West Africa tech & finance hub", "Artisanal fishing", "Coconut"],
      minerals: ["Offshore oil & gas", "Silica sand", "Bitumen"],
    },
    heritageLandmarks: ["Lekki Conservation Centre", "Freedom Park", "Badagry Heritage Sites"],
    signatureDishes: ["Ofada Rice & Ayamase", "Ewa Agoyin", "Boli & Groundnut"],
    visitorTip: "Plan around Third Mainland & Lekki rush hours; use BRT or ride-hailing during off-peak windows.",
    wikiPhotoTitles: ["Lekki_Conservation_Centre", "Freedom_Park_(Lagos)", "Lagos"],
  },
  {
    state: "FCT Abuja",
    capital: "Abuja",
    zone: "North-Central",
    tagline: "Centre of Unity",
    richIn: {
      crafts: ["Bwari pottery", "Contemporary sculpture", "Beadwork"],
      commerceAndAgro: ["Federal civic hub", "Yam & maize", "Fresh vegetables"],
      minerals: ["Marble", "Clay", "Gold & talc"],
    },
    heritageLandmarks: ["Aso Rock", "Nigerian National Mosque", "National Christian Centre"],
    signatureDishes: ["Abuja Suya", "Masa", "Cosmopolitan grills"],
    visitorTip: "Morning hikes at Katampe or Maitama hills beat the midday sun; ride-hailing works reliably citywide.",
    wikiPhotoTitles: ["Aso_Rock", "Nigerian_National_Mosque", "Abuja"],
  },
  {
    state: "Anambra",
    capital: "Awka",
    zone: "South-East",
    tagline: "Light of the Nation",
    richIn: {
      crafts: ["Awka blacksmithing", "Wood carving", "Cane furniture"],
      commerceAndAgro: ["Onitsha Main Market", "Nnewi manufacturing", "Oil palm & rice"],
      minerals: ["Natural gas", "Crude oil", "Clay & iron ore"],
    },
    heritageLandmarks: ["Ogbunike Caves", "Igbo-Ukwu Bronze Museum", "Agulu Lake"],
    signatureDishes: ["Ofe Onugbu", "Ofe Nsala (White Soup)", "Abacha"],
    visitorTip: "Remove shoes before entering the sacred Ogbunike Caves as required by local tradition.",
    wikiPhotoTitles: ["Ogbunike_Caves", "Igbo-Ukwu", "Anambra_State"],
  },
  {
    state: "Rivers",
    capital: "Port Harcourt",
    zone: "South-South",
    tagline: "Treasure Base of the Nation",
    richIn: {
      crafts: ["Canoe building", "Shell craft", "Masquerade regalia"],
      commerceAndAgro: ["Energy & maritime hub", "Fisheries", "Oil palm & cassava"],
      minerals: ["Crude oil", "Natural gas", "Glass sand"],
    },
    heritageLandmarks: ["Port Harcourt Pleasure Park", "Isaac Boro Park", "Bonny Finima Nature Park"],
    signatureDishes: ["Fisherman Soup", "Bole & Roasted Fish", "Native Soup"],
    visitorTip: "Evening Bole & Fish is a Port Harcourt ritual—ask locals for their favorite neighborhood grill.",
    wikiPhotoTitles: ["Port_Harcourt", "Bonny_Island", "Rivers_State"],
  },
  {
    state: "Oyo",
    capital: "Ibadan",
    zone: "South-West",
    tagline: "Pace Setter State",
    richIn: {
      crafts: ["Calabash carving", "Handloom Aso-Oke", "Leatherwork"],
      commerceAndAgro: ["Cocoa", "Cassava & cashew", "Maize"],
      minerals: ["Marble", "Clay", "Aquamarine & gold"],
    },
    heritageLandmarks: ["Cocoa House", "Bower's Tower", "Ado-Awaye Suspended Lake"],
    signatureDishes: ["Amala, Gbegiri & Ewedu (Abula)", "Asaro", "Akara"],
    visitorTip: "Visit Ado-Awaye—one of only two suspended lakes in the world—and try authentic Ibadan Amala.",
    wikiPhotoTitles: ["Cocoa_House", "Bower's_Tower", "Ado-Awaye"],
  },
  {
    state: "Enugu",
    capital: "Enugu",
    zone: "South-East",
    tagline: "Coal City State",
    richIn: {
      crafts: ["Cane weaving", "Pottery", "Traditional woodwork"],
      commerceAndAgro: ["Yam & cassava", "Palm produce", "Tech & hospitality"],
      minerals: ["Coal", "Limestone", "Iron ore & lead/zinc"],
    },
    heritageLandmarks: ["Ngwo Pine Forest", "Awhum Waterfall", "Nike Lake Resort"],
    signatureDishes: ["Okpa (Bambara pudding)", "Abacha", "Nkwobi"],
    visitorTip: "Grab hot Okpa wrapped in banana leaves in the morning—Enugu's beloved street breakfast.",
    wikiPhotoTitles: ["Ngwo_Pine_Forest", "Awhum_Waterfall", "Enugu"],
  },
  {
    state: "Kaduna",
    capital: "Kaduna",
    zone: "North-West",
    tagline: "Centre of Learning",
    richIn: {
      crafts: ["Hand-woven textiles", "Brass & bronze work", "Nok terracotta heritage"],
      commerceAndAgro: ["Kachia ginger", "Maize & sorghum", "Cotton"],
      minerals: ["Gold", "Gemstones", "Kaolin & graphite"],
    },
    heritageLandmarks: ["Kajuru Castle", "Nok Village", "Matsirga Waterfalls"],
    signatureDishes: ["Tuwo Masara & Miyan Taushe", "Masa", "Suya"],
    visitorTip: "Zaria and southern Kaduna hills cool down nicely at night; carry a light layer.",
    wikiPhotoTitles: ["Kajuru_Castle", "Nok_culture", "Kaduna_State"],
  },
  {
    state: "Edo",
    capital: "Benin City",
    zone: "South-South",
    tagline: "Heartbeat of the Nation",
    richIn: {
      crafts: ["Igun Street Benin bronze casting", "Wood & ivory carving", "Coral beadwork"],
      commerceAndAgro: ["Rubber", "Oil palm & cocoa", "Timber"],
      minerals: ["Crude oil", "Bitumen", "Limestone & marble"],
    },
    heritageLandmarks: ["Royal Palace of the Oba of Benin", "Benin Moat (Iyan Edo)", "Igun Street Guilds"],
    signatureDishes: ["Owo Soup & Plantain", "Black Soup (Omoebe)", "Pounded Yam"],
    visitorTip: "Walk Igun Street to watch 800-year-old bronze-casting guilds work live.",
    wikiPhotoTitles: ["Royal_Palace_of_the_Oba_of_Benin", "Benin_Moat", "Benin_City"],
  },
  {
    state: "Delta",
    capital: "Asaba",
    zone: "South-South",
    tagline: "The Big Heart",
    richIn: {
      crafts: ["Brass casting", "Pottery & wood carving", "Boat making"],
      commerceAndAgro: ["Rubber & oil palm", "Cassava", "Timber"],
      minerals: ["Crude oil", "Natural gas", "Silica sand & marble"],
    },
    heritageLandmarks: ["Nana Living History Museum (Koko)", "River Niger Bridge", "Abraka Turf"],
    signatureDishes: ["Banga Soup & Starch (Usi)", "Fresh Fish Pepper Soup", "Owo"],
    visitorTip: "Enjoy Banga & Starch fresh and hot; Koko's Nana Museum is a historic architectural gem.",
    wikiPhotoTitles: ["Nana_Living_History_Museum", "Asaba", "Delta_State"],
  },
  {
    state: "Ogun",
    capital: "Abeokuta",
    zone: "South-West",
    tagline: "Gateway State",
    richIn: {
      crafts: ["Adire indigo tie-dye (Itoku)", "Pottery", "Wood carving"],
      commerceAndAgro: ["Industrial manufacturing corridor", "Cassava & cocoa", "Kolanut"],
      minerals: ["Limestone", "Phosphate", "Bitumen & clay"],
    },
    heritageLandmarks: ["Olumo Rock", "Sungbo's Eredo", "OOPL Wildlife Park"],
    signatureDishes: ["Ofada Rice", "Ikokore", "Obe Amala"],
    visitorTip: "Bargain warmly at Itoku Adire Market; Olumo Rock has both stairs and an elevator.",
    wikiPhotoTitles: ["Olumo_Rock", "Sungbo's_Eredo", "Abeokuta"],
  },
  {
    state: "Cross River",
    capital: "Calabar",
    zone: "South-South",
    tagline: "The People's Paradise",
    richIn: {
      crafts: ["Cane weaving", "Wood carving", "Ekpe beadwork"],
      commerceAndAgro: ["Eco-tourism", "Cocoa & oil palm", "Plantain & rubber"],
      minerals: ["Barite", "Limestone", "Uranium & oil"],
    },
    heritageLandmarks: ["Obudu Mountain Resort", "Cross River National Park", "Marina Resort"],
    signatureDishes: ["Edikang Ikong", "Afia Efere", "Ekpang Nkukwo"],
    visitorTip: "Calabar is famously clean and pedestrian-friendly; December hosts Africa's biggest street carnival.",
    wikiPhotoTitles: ["Obudu_Mountain_Resort", "Cross_River_National_Park", "Calabar"],
  },
  {
    state: "Akwa Ibom",
    capital: "Uyo",
    zone: "South-South",
    tagline: "Land of Promise",
    richIn: {
      crafts: ["Ikot Ekpene raffia weaving", "Cane furniture", "Pottery"],
      commerceAndAgro: ["Oil palm", "Fisheries", "Cassava & cocoa"],
      minerals: ["Crude oil", "Natural gas", "Limestone & salt"],
    },
    heritageLandmarks: ["Ibeno Beach", "Amalgamation House (Ikot Abasi)", "Ibom Plaza"],
    signatureDishes: ["Afang Soup", "Atama & Editan Soup", "Ekpang Nkukwo"],
    visitorTip: "Ibeno Beach stretches over 30 km—ideal for sunset walks; Ikot Ekpene is Nigeria's raffia capital.",
    wikiPhotoTitles: ["Ibeno_Beach", "Uyo", "Akwa_Ibom_State"],
  },
  {
    state: "Plateau",
    capital: "Jos",
    zone: "North-Central",
    tagline: "Home of Peace and Tourism",
    richIn: {
      crafts: ["Tin-smelting artifacts", "Bead & wire crafts", "Woolen knits"],
      commerceAndAgro: ["Irish potatoes", "Carrots & strawberries", "Cabbage"],
      minerals: ["Tin", "Columbite", "Sapphire & ruby"],
    },
    heritageLandmarks: ["Shere Hills", "Jos Wildlife Park", "Riyom Rock"],
    signatureDishes: ["Roasted Irish Potatoes & Pepper Sauce", "Gwote", "Acha"],
    visitorTip: "Significantly cooler than most of Nigeria—pack a warm jacket even in dry season.",
    wikiPhotoTitles: ["Shere_Hills", "Jos", "Plateau_State"],
  },
  {
    state: "Borno",
    capital: "Maiduguri",
    zone: "North-East",
    tagline: "Home of Peace",
    richIn: {
      crafts: ["Kanuri embroidery", "Leatherwork", "Mat weaving"],
      commerceAndAgro: ["Gum arabic", "Millet & cowpeas", "Lake Chad fisheries"],
      minerals: ["Trona (potash)", "Diatomite", "Gypsum"],
    },
    heritageLandmarks: ["Shehu of Borno's Palace", "Lake Chad Basin", "Rabeh's Fort"],
    signatureDishes: ["Miyan Kuka", "Kunun Gyada", "Kanuri meat stews"],
    visitorTip: "Try Kunun Gyada (groundnut-rice pap) for breakfast; confirm route clearances outside Maiduguri.",
    wikiPhotoTitles: ["Maiduguri", "Borno_State", "Lake_Chad"],
  },
  {
    state: "Adamawa",
    capital: "Yola",
    zone: "North-East",
    tagline: "Land of Beauty",
    richIn: {
      crafts: ["Calabash carving", "Leather goods", "Pottery"],
      commerceAndAgro: ["Cotton & groundnuts", "Livestock", "Maize"],
      minerals: ["Bentonite", "Gypsum", "Kaolin & magnesite"],
    },
    heritageLandmarks: ["Sukur Cultural Landscape (UNESCO)", "Lamido's Palace", "Mandara Highlands"],
    signatureDishes: ["Masau", "Grilled Benue Fish", "Local grain porridges"],
    visitorTip: "Visiting Sukur UNESCO Cultural Landscape requires a sturdy vehicle and local highland guide.",
    wikiPhotoTitles: ["Sukur_Cultural_Landscape", "Adamawa_State", "Yola,_Nigeria"],
  },
  {
    state: "Sokoto",
    capital: "Sokoto",
    zone: "North-West",
    tagline: "Seat of the Caliphate",
    richIn: {
      crafts: ["Fine Moroccan leatherwork", "Calabash decoration", "Embroidery"],
      commerceAndAgro: ["Millet & onions", "Livestock", "Garlic"],
      minerals: ["Limestone", "Phosphate", "Gypsum"],
    },
    heritageLandmarks: ["Sultan's Palace", "Hubbare (Tomb of Usman dan Fodio)", "Waziri Junaidu Museum"],
    signatureDishes: ["Kilishi", "Tuwo da Miyan Shuwaka", "Fura"],
    visitorTip: "Seek local guide permission before photographing historic palace grounds.",
    wikiPhotoTitles: ["Sokoto_Caliphate", "Sokoto_State", "Sokoto"],
  },
  {
    state: "Katsina",
    capital: "Katsina",
    zone: "North-West",
    tagline: "Home of Hospitality",
    richIn: {
      crafts: ["Pottery", "Leatherwork", "Mat weaving"],
      commerceAndAgro: ["Cotton & groundnuts", "Millet", "Sorghum"],
      minerals: ["Kaolin", "Marble", "Silica sand"],
    },
    heritageLandmarks: ["Gobarau Minaret", "Kusugu Well (Daura)", "Emir's Palace"],
    signatureDishes: ["Dan Wake", "Fura da Nono", "Tuwo"],
    visitorTip: "Modest dress is appreciated when visiting historic emirate sites like Gobarau Minaret.",
    wikiPhotoTitles: ["Gobarau_Minaret", "Katsina_State", "Katsina"],
  },
  {
    state: "Kwara",
    capital: "Ilorin",
    zone: "North-Central",
    tagline: "State of Harmony",
    richIn: {
      crafts: ["Ilorin Aso-Oke weaving", "Dada pottery", "Leatherwork"],
      commerceAndAgro: ["Yam & cassava", "Sorghum", "Shea butter"],
      minerals: ["Limestone", "Marble", "Gold & kaolin"],
    },
    heritageLandmarks: ["Owu Waterfalls", "Esie Soapstone Museum", "Sobi Hill"],
    signatureDishes: ["Wara (fresh cheese)", "Amala & Gbegiri", "Masa"],
    visitorTip: "Esie Museum houses over 800 ancient soapstone figurines—one of West Africa's great treasures.",
    wikiPhotoTitles: ["Owu_Waterfalls", "Esie_Museum", "Ilorin"],
  },
  {
    state: "Benue",
    capital: "Makurdi",
    zone: "North-Central",
    tagline: "Food Basket of the Nation",
    richIn: {
      crafts: ["Tiv Anger striped weaving", "Pottery", "Wood carving"],
      commerceAndAgro: ["Yams", "Soybeans & citrus", "Rice"],
      minerals: ["Limestone", "Coal", "Barite & gypsum"],
    },
    heritageLandmarks: ["River Benue Bridge", "Tor Tiv Palace", "Ushongo Hills"],
    signatureDishes: ["Pounded Yam & Egusi", "Okoho Soup", "Fresh Benue Oranges"],
    visitorTip: "Pick up fresh yams and sweet Benue oranges along roadside harvest markets.",
    wikiPhotoTitles: ["Benue_River", "Benue_State", "Makurdi"],
  },
  {
    state: "Imo",
    capital: "Owerri",
    zone: "South-East",
    tagline: "Eastern Heartland",
    richIn: {
      crafts: ["Raffia work", "Wood carving", "Handloom weaving"],
      commerceAndAgro: ["Oil palm", "Rubber & cassava", "Hospitality & entertainment"],
      minerals: ["Crude oil", "Natural gas", "White clay & lead/zinc"],
    },
    heritageLandmarks: ["Oguta Lake", "Mbari Cultural Centre", "Akachi Monument"],
    signatureDishes: ["Ofe Owerri", "Ugba & Stockfish", "Nkwobi"],
    visitorTip: "Owerri is renowned for weekend hospitality and nightlife—book hotels early on Fridays.",
    wikiPhotoTitles: ["Oguta_Lake", "Akachi_Monument", "Owerri"],
  },
  {
    state: "Abia",
    capital: "Umuahia",
    zone: "South-East",
    tagline: "God's Own State",
    richIn: {
      crafts: ["Aba leather shoes & garments", "Akwete handwoven cloth", "Metal fabrication"],
      commerceAndAgro: ["Ariaria commercial hub", "Oil palm & cassava", "Cashew"],
      minerals: ["Crude oil & gas", "Gold", "Lead/zinc & limestone"],
    },
    heritageLandmarks: ["National War Museum (Umuahia)", "Ojukwu Bunker", "Azumini Blue River"],
    signatureDishes: ["Ofe Oha", "Ukwa (Breadfruit)", "Acha"],
    visitorTip: "Visit Ariaria Market in Aba for bespoke leatherwork and Akwete village for handwoven cloth.",
    wikiPhotoTitles: ["National_War_Museum,_Umuahia", "Aba,_Nigeria", "Abia_State"],
  },
  {
    state: "Osun",
    capital: "Osogbo",
    zone: "South-West",
    tagline: "Land of Virtue",
    richIn: {
      crafts: ["Adire dyeing", "Brass casting", "Calabash & wood sculpture"],
      commerceAndAgro: ["Cocoa", "Oil palm", "Yam"],
      minerals: ["Gold", "Talc", "Granite & feldspar"],
    },
    heritageLandmarks: ["Osun-Osogbo Sacred Grove (UNESCO)", "Ile-Ife Oranmiyan Staff", "Erin-Ijesha Waterfalls"],
    signatureDishes: ["Ikokore", "Amala & Ilasa Soup", "Iyan"],
    visitorTip: "Respect photography rules inside the Osun Sacred Grove shrines; Erin-Ijesha has 7 cascading levels.",
    wikiPhotoTitles: ["Osun-Osogbo", "Ife", "Erin-Ijesha_Waterfalls"],
  },
  {
    state: "Ondo",
    capital: "Akure",
    zone: "South-West",
    tagline: "Sunshine State",
    richIn: {
      crafts: ["Raffia weaving", "Cane furniture", "Owo terracotta & woodwork"],
      commerceAndAgro: ["Top cocoa producer", "Oil palm", "Rubber"],
      minerals: ["Bitumen (largest deposit in Africa)", "Glass sand", "Limestone"],
    },
    heritageLandmarks: ["Idanre Hills", "Palace of the Olowo of Owo", "Ebomi Lake"],
    signatureDishes: ["Iyan (Pounded Yam) & Efo Riro", "Marugbo Soup", "Pupuru"],
    visitorTip: "Wear good grip shoes for the 600+ steps up the historic Idanre Hills.",
    wikiPhotoTitles: ["Idanre_Hill", "Owo", "Ondo_State"],
  },
  {
    state: "Bauchi",
    capital: "Bauchi",
    zone: "North-East",
    tagline: "Pearl of Tourism",
    richIn: {
      crafts: ["Traditional embroidery", "Brass work", "Wood carving"],
      commerceAndAgro: ["Millet & rice", "Livestock", "Eco-tourism"],
      minerals: ["Cassiterite", "Columbite", "Gold & limestone"],
    },
    heritageLandmarks: ["Yankari National Park (Wikki Warm Springs)", "Sumu Wildlife Park", "Tafawa Balewa Tomb"],
    signatureDishes: ["Tuwo da Miyan Kuka", "Kilishi", "Fura"],
    visitorTip: "Wikki Warm Springs stays ~31°C year-round—bring swimwear and watch for cheeky baboons!",
    wikiPhotoTitles: ["Yankari_National_Park", "Bauchi_State", "Bauchi"],
  },
  {
    state: "Niger",
    capital: "Minna",
    zone: "North-Central",
    tagline: "The Power State",
    richIn: {
      crafts: ["Bida brass & glasswork", "Hand-woven mats", "Pottery"],
      commerceAndAgro: ["Hydropower hubs", "Yam & rice", "Shea nuts & sugarcane"],
      minerals: ["Gold", "Talc", "Iron ore & silica sand"],
    },
    heritageLandmarks: ["Zuma Rock", "Kainji Dam", "Gurara Falls"],
    signatureDishes: ["Masasa", "Pounded Yam", "Fresh River Fish"],
    visitorTip: "Gurara Falls is at its most dramatic right after the rainy season (Sept–Nov).",
    wikiPhotoTitles: ["Zuma_Rock", "Kainji_Dam", "Gurara_Falls"],
  },
  {
    state: "Ebonyi",
    capital: "Abakaliki",
    zone: "South-East",
    tagline: "Salt of the Nation",
    richIn: {
      crafts: ["Pottery", "Mat weaving", "Traditional carvings"],
      commerceAndAgro: ["Abakaliki rice", "Yam", "Cassava"],
      minerals: ["Salt (Okposi/Uburu)", "Lead/zinc", "Limestone & gold"],
    },
    heritageLandmarks: ["Amanchore Cave", "Green Lake (Abakaliki)", "Uburu Salt Lake"],
    signatureDishes: ["Abakaliki Rice & Palm-Oil Stew", "Ofe Akwu", "Okpa"],
    visitorTip: "Sample locally parboiled Abakaliki rice directly from millers for unmatched aroma.",
    wikiPhotoTitles: ["Abakaliki", "Ebonyi_State"],
  },
  {
    state: "Ekiti",
    capital: "Ado-Ekiti",
    zone: "South-West",
    tagline: "Land of Honour and Integrity",
    richIn: {
      crafts: ["Wood carving", "Pottery", "Mat weaving"],
      commerceAndAgro: ["Cocoa", "Yam & plantain", "Oil palm"],
      minerals: ["Kaolin", "Granite", "Feldspar"],
    },
    heritageLandmarks: ["Ikogosi Warm Springs", "Arinta Waterfall", "Fajuyi Memorial Park"],
    signatureDishes: ["Iyan (Pounded Yam) & Efo Elegusi", "Amala"],
    visitorTip: "Pair Ikogosi Warm & Cold Springs with nearby Arinta Waterfall in a single afternoon trip.",
    wikiPhotoTitles: ["Ikogosi_Warm_Springs", "Ekiti_State"],
  },
  {
    state: "Bayelsa",
    capital: "Yenagoa",
    zone: "South-South",
    tagline: "Glory of All Lands",
    richIn: {
      crafts: ["Dugout canoe carving", "Net weaving", "Shell art"],
      commerceAndAgro: ["Aquaculture & fishing", "Plantain & coconut", "Cassava"],
      minerals: ["Crude oil", "Natural gas", "Clay"],
    },
    heritageLandmarks: ["Oloibiri Oil Museum (1956)", "Ox-Bow Lake", "Nembe Creek"],
    signatureDishes: ["Kekefiyai (Plantain & Fish)", "Polofiyai", "Banga"],
    visitorTip: "Riverine trips often use speedboats—keep waterproof pouches handy for electronics.",
    wikiPhotoTitles: ["Oloibiri_Oilfield", "Yenagoa", "Bayelsa_State"],
  },
  {
    state: "Kebbi",
    capital: "Birnin Kebbi",
    zone: "North-West",
    tagline: "Land of Equity",
    richIn: {
      crafts: ["Traditional fishing nets", "Basketry", "Pottery"],
      commerceAndAgro: ["Rice", "Onions", "River fishing"],
      minerals: ["Gold", "Salt", "Clay"],
    },
    heritageLandmarks: ["Argungu Fishing Festival Grounds", "Kanta Museum", "Girmache Shrine"],
    signatureDishes: ["Fresh River-Fish Pepper Soup", "Tuwo Shinkafa"],
    visitorTip: "February–March is peak season for Argungu cultural and fishing events.",
    wikiPhotoTitles: ["Argungu_Fishing_Festival", "Kebbi_State"],
  },
  {
    state: "Jigawa",
    capital: "Dutse",
    zone: "North-West",
    tagline: "The New World",
    richIn: {
      crafts: ["Leatherworks", "Traditional mat weaving", "Pottery"],
      commerceAndAgro: ["Sesame & gum arabic", "Millet", "Date palms"],
      minerals: ["Dutse granite", "Kaolin", "Silica"],
    },
    heritageLandmarks: ["Birnin Kudu Rock Paintings", "Dutse Rock Formations", "Hadejia-Nguru Wetlands"],
    signatureDishes: ["Tuwo Shinkafa & Miyan Kuka", "Dambu"],
    visitorTip: "Great stopover for ancient Sahelian rock art and migratory birdwatching in Hadejia-Nguru.",
    wikiPhotoTitles: ["Dutse", "Jigawa_State"],
  },
  {
    state: "Zamfara",
    capital: "Gusau",
    zone: "North-West",
    tagline: "Farming is Our Pride",
    richIn: {
      crafts: ["Blacksmithing", "Cotton spinning", "Weaving"],
      commerceAndAgro: ["Cotton & sorghum", "Groundnuts", "Livestock"],
      minerals: ["Gold", "Iron ore", "Manganese"],
    },
    heritageLandmarks: ["Kuyambana Game Reserve", "Bakura Ancient Sites", "Kiyawa Ruins"],
    signatureDishes: ["Tuwo da Miyan Wake", "Fura da Nono"],
    visitorTip: "Stick to main transit corridors and check local travel advisories before rural trips.",
    wikiPhotoTitles: ["Gusau", "Zamfara_State"],
  },
  {
    state: "Gombe",
    capital: "Gombe",
    zone: "North-East",
    tagline: "Jewel in the Savannah",
    richIn: {
      crafts: ["Hand-loomed cloth", "Basketry", "Pottery"],
      commerceAndAgro: ["Cotton", "Groundnuts", "Maize"],
      minerals: ["Gypsum", "Coal", "Limestone & gemstones"],
    },
    heritageLandmarks: ["Bima Hill", "Tangale Peak", "Dadin Kowa Dam"],
    signatureDishes: ["Tuwo da Miyan Kuka", "Kilishi"],
    visitorTip: "Tangale Peak offers a rewarding half-day hike with panoramic savannah views.",
    wikiPhotoTitles: ["Gombe_State", "Tangale_Peak"],
  },
  {
    state: "Taraba",
    capital: "Jalingo",
    zone: "North-East",
    tagline: "Nature's Gift to the Nation",
    richIn: {
      crafts: ["Wood carving", "Pottery", "Cane furniture"],
      commerceAndAgro: ["Mambilla highland tea", "Coffee & cattle", "Yams"],
      minerals: ["Sapphire", "Barite", "Lead & zinc"],
    },
    heritageLandmarks: ["Mambilla Plateau", "Gashaka-Gumti National Park", "Chappal Waddi"],
    signatureDishes: ["Mambilla Fresh Dairy", "Pounded Yam & Bushmeat/Fish"],
    visitorTip: "Mambilla Plateau has a cool temperate climate—pack warm clothing year-round.",
    wikiPhotoTitles: ["Mambilla_Plateau", "Gashaka-Gumti_National_Park"],
  },
  {
    state: "Yobe",
    capital: "Damaturu",
    zone: "North-East",
    tagline: "Pride of the Sahel",
    richIn: {
      crafts: ["Straw mat making", "Leather crafting", "Basketry"],
      commerceAndAgro: ["Gum arabic", "Groundnuts", "Millet"],
      minerals: ["Gypsum", "Trona", "Clay"],
    },
    heritageLandmarks: ["Dufuna Canoe (8,000 yrs old)", "Birni Ngazargamu Ruins", "Bade Fishing Festival"],
    signatureDishes: ["Tuwo da Miyan Wake", "Kunun Gyada"],
    visitorTip: "Visit the Dufuna Canoe exhibition—Africa's oldest known boat (~8,000 years old).",
    wikiPhotoTitles: ["Birni_Ngazargamu", "Dufuna_canoe"],
  },
  {
    state: "Kogi",
    capital: "Lokoja",
    zone: "North-Central",
    tagline: "The Confluence State",
    richIn: {
      crafts: ["Blacksmithing", "Cane weaving", "Nupe-style pottery"],
      commerceAndAgro: ["Cashew nuts", "Cassava & yam", "Coffee"],
      minerals: ["Itakpe iron ore", "Coal", "Limestone & marble"],
    },
    heritageLandmarks: ["Niger-Benue Confluence Point", "Mount Patti", "Lord Lugard's Residence"],
    signatureDishes: ["Okongoro Soup", "Ikokore", "Fresh Confluence Fish"],
    visitorTip: "Visit Mount Patti at sunset for the iconic view of the Niger and Benue rivers meeting.",
    wikiPhotoTitles: ["Lokoja", "Mount_Patti", "Kogi_State"],
  },
  {
    state: "Nasarawa",
    capital: "Lafia",
    zone: "North-Central",
    tagline: "Home of Solid Minerals",
    richIn: {
      crafts: ["Mat weaving", "Traditional pottery", "Blacksmithing"],
      commerceAndAgro: ["Sesame seed", "Yam", "Rice"],
      minerals: ["Keana salt", "Barite", "Gemstones & columbite"],
    },
    heritageLandmarks: ["Farin Ruwa Falls", "Keana Salt Village", "Peperuwa Lake"],
    signatureDishes: ["Tuwo Shinkafa", "Grilled Fish"],
    visitorTip: "Farin Ruwa Falls is dramatic during peak rains; Keana Salt Village preserves centuries-old salt making.",
    wikiPhotoTitles: ["Farin_Ruwa_Falls", "Nasarawa_State"],
  },
];

export const NIGERIA_HERITAGE_GUIDE: Record<string, StateTourIntel> = Object.fromEntries(
  RAW_STATES.map((item) => {
    const id = item.state.toLowerCase().replace(/\s+/g, "-");
    const audioNarrationScript = `Welcome to ${item.state} State, the ${item.tagline} in Nigeria's ${item.zone}. The people here are rich in ${item.richIn.crafts[0]}, ${item.richIn.commerceAndAgro[0]}, and ${item.richIn.minerals[0]}. Explore iconic heritage like ${item.heritageLandmarks[0]}, enjoy signature ${item.signatureDishes[0]}, and remember: ${item.visitorTip}`;
    return [
      id,
      {
        ...item,
        id,
        audioNarrationScript,
      },
    ];
  })
);

export function lookupStateHeritage(stateName?: string | null): StateTourIntel | null {
  if (!stateName) return null;
  const cleaned = stateName
    .replace(/\s+state$/i, "")
    .trim()
    .toLowerCase();
  if (!cleaned) return null;
  if (cleaned === "abuja" || cleaned === "fct" || cleaned === "fct abuja") {
    return NIGERIA_HERITAGE_GUIDE["fct-abuja"] ?? null;
  }
  const byId = NIGERIA_HERITAGE_GUIDE[cleaned.replace(/\s+/g, "-")];
  if (byId) return byId;
  return (
    Object.values(NIGERIA_HERITAGE_GUIDE).find(
      (s) => s.state.toLowerCase() === cleaned || s.capital.toLowerCase() === cleaned
    ) ?? null
  );
}
