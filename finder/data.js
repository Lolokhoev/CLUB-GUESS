export const CATEGORIES = [
  "Ворота и двери","Строительство и ремонт","Стройматериалы","Окна и фасады","Телефоны и электроника",
  "Бытовая техника","Компьютеры и аксессуары","Одежда","Обувь","Детские товары","Мебель",
  "Товары для дома","Авто и запчасти","Инструменты","Косметика и парфюмерия","Украшения",
  "Продукты и фермерские товары","Ремесло и подарки","Оптовые поставки","Другое"
];

export const SOURCES = [
  {id:"avito",name:"Авито",type:"Доска объявлений",desc:"Частные объявления, магазины и услуги по всей России. Прямой поиск и поиск индексируемых объявлений.",url:"https://www.avito.ru/",badge:"Вся Россия",symbol:"А"},
  {id:"berkat",name:"Berkat.ru",type:"Доска объявлений Ингушетии",desc:"Объявления по товарам, услугам, мебели, технике, строительству и транспорту. На сайте есть собственные группы VK и Telegram.",url:"https://m.berkat.ru/",badge:"Ингушетия",symbol:"Б"},
  {id:"berkat-vk",name:"Berkat — ВКонтакте",type:"Публичные группы объявлений",desc:"Официальные группы Berkat: общая, авто, женская и мобильная тематика.",url:"https://vk.com/Berkat",badge:"VK",symbol:"VK"},
  {id:"berkat-tg",name:"Berkat — Telegram",type:"Публичные каналы объявлений",desc:"Каналы Berkat: общий, бизнес, мебель, авто, село, недвижимость и мобильная тематика.",url:"https://t.me/berkat_ru",badge:"Telegram",symbol:"TG"},
  {id:"awito95",name:"Авито Чечня / Ингушетия",type:"Публичная Telegram-группа",desc:"Публичная группа объявлений по Чечне и Ингушетии. Объявления и контакты нужно проверять в оригинале.",url:"https://t.me/awito95_06",badge:"Telegram",symbol:"TG"},
  {id:"ingberkat",name:"Беркат — общий раздел",type:"Публичный Telegram-канал",desc:"Региональный общий раздел объявлений Ингушетии. Используй как точку входа к предложениям.",url:"https://t.me/IngBerkat",badge:"Ингушетия",symbol:"TG"},
  {id:"ingphone",name:"Беркат — телефоны Ингушетии",type:"Публичная Telegram-группа",desc:"Отдельное сообщество для телефонов, ноутбуков, ПК и мобильной техники. Не выгружай закрытые публикации и участников.",url:"https://t.me/IngPhone",badge:"Ингушетия",symbol:"TG"},
  {id:"berkatmobi",name:"Беркат Моби",type:"Публичный Telegram-канал",desc:"Публичные посты о телефонах, ноутбуках, компьютерах и технике; встречаются предложения региональных магазинов.",url:"https://t.me/berkat_mobi",badge:"Ингушетия",symbol:"TG"},
  {id:"ingads",name:"Ингушетия — объявления и реклама",type:"Публичный Telegram-канал",desc:"Площадка для объявлений о товарах, услугах и магазинах. Реклама размещается по правилам администратора.",url:"https://t.me/ingushetiaobyavleniy",badge:"Ингушетия",symbol:"TG"},
  {id:"dag-avito",name:"Авито Дагестан",type:"Публичная Telegram-группа",desc:"Публичная группа объявлений: купля, продажа, аренда и услуги по Дагестану и Кавказу.",url:"https://t.me/avitomahachkalakaspiysk",badge:"Дагестан",symbol:"TG"},
  {id:"dag-avito-channel",name:"Авито Дагестана — канал",type:"Публичный Telegram-канал",desc:"Канал объявлений по Дагестану и Кавказу. Проверяй дату публикации и активность продавца.",url:"https://t.me/avitodag0500",badge:"Дагестан",symbol:"TG"},
  {id:"kurbanov-opt",name:"Kurbanov Opt",type:"Публичный Telegram-канал магазина",desc:"Оптовая детская одежда; в публичной публикации указаны адрес магазина в Хасавюрте, WhatsApp и Instagram.",url:"https://t.me/kurbanov_opt",badge:"Дагестан",symbol:"TG"},
  {id:"ingstore",name:"Ing Store",type:"Публичный Telegram-канал магазина",desc:"Публичная страница продавца техники Apple; в объявлении Беркат Моби указан менеджер для связи.",url:"https://t.me/ing_store1",badge:"Ингушетия",symbol:"TG"},
  {id:"kavkaz",name:"Kavkaz Market",type:"Региональная торговая площадка",desc:"Объявления и магазины по городам трёх республик. Условия использования нужно проверить перед коммерческим использованием сведений.",url:"https://kavkaz-market.ru/",badge:"3 региона",symbol:"К"},
  {id:"kupitak",name:"КупиТак — партнёры",type:"Каталог продавцов",desc:"Каталог партнёров по категориям. Не используй автоматизированное копирование каталога без отдельного разрешения.",url:"https://kupitak.ru/partners",badge:"Категории",symbol:"КТ"},
  {id:"govzal",name:"Govzal — магазины",type:"Маркетплейс Ингушетии",desc:"Местные магазины, ремесленники, одежда, товары для дома и фермерские товары.",url:"https://govzal.ru/stores",badge:"Ингушетия",symbol:"G"},
  {id:"vk",name:"ВКонтакте",type:"Сообщества и публичные записи",desc:"Публичные страницы, группы объявлений и магазины. Поиск через открытый веб-индекс; содержание проверяй в самой соцсети.",url:"https://vk.com/",badge:"Соцсеть",symbol:"VK"},
  {id:"telegram",name:"Telegram",type:"Публичные каналы и группы",desc:"Индексируемые публичные каналы и группы. Не собирать участников, закрытые сообщения и посты автоматически.",url:"https://t.me/",badge:"Соцсеть",symbol:"TG"},
  {id:"instagram",name:"Instagram",type:"Публичные бизнес-страницы",desc:"Публичные страницы продавцов. Для первого контакта открой профиль и отправь сообщение вручную; универсальной предзаполненной ссылки на текст нет.",url:"https://www.instagram.com/",badge:"Соцсеть",symbol:"IG"},
  {id:"ok",name:"Одноклассники",type:"Публичные группы",desc:"Открытые торговые группы и страницы по регионам.",url:"https://ok.ru/",badge:"Соцсеть",symbol:"OK"},
  {id:"2gis",name:"2ГИС",type:"Карты и организации",desc:"Поиск организаций по названию или товарной категории. Не выгружай и не сохраняй данные API без подходящей лицензии.",url:"https://2gis.ru/",badge:"Карты",symbol:"2"},
  {id:"yandex",name:"Яндекс Карты",type:"Карты и организации",desc:"Поиск магазинов, мастерских и поставщиков по городу и категории. Используй как каталог ссылок, а не для нелицензионной выгрузки.",url:"https://yandex.ru/maps/",badge:"Карты",symbol:"Я"}
];

export const SEED_LEADS = [
  {
    id:"berkat-techno-comp", name:"Техно Комп", category:"Компьютеры и аксессуары", sellerType:"Магазин",
    region:"Ингушетия", city:"Назрань", products:"Компьютеры, ноутбуки, кресла, PS5, МФУ и принтеры; новая и б/у техника с гарантией; ремонт; в объявлении заявлены trade-in и рассрочка без банков.",
    address:"Назрань, улица Московская, 10", phone:"+7 922 560-44-00", contact:"https://www.instagram.com/tehno_comp/",
    social:"@tehno_comp", sourceUrl:"https://ginfo.berkat.ru/kompyuter/nastolnye-pk",
    sourceName:"Berkat · объявление ID 6957759 · снимок страницы от 06.10.2026",
    status:"Найден", installment:"Заявлена продавцом",
    installmentDetails:"В объявлении указана рассрочка без банков. Договор, конечную цену, порядок просрочки и сторону финансирования не проверяли.",
    commission:"", sharia:"Не проверено",
    notes:"Потенциальный магазин-партнёр. Объявление найдено через веб-индекс; активность и текущие контакты проверить. Не считать рассрочку соответствующей Шариату без проверки договора.",
    createdAt:"2026-12-24", listingDate:"06.10.2026", sourceId:"berkat"
  },
  {
    id:"berkat-mebvaynax", name:"Мебель06 / Mebvaynax06", category:"Мебель", sellerType:"Магазин",
    region:"Ингушетия", city:"Назрань", products:"Диваны, столы, стулья, кухни, спальни, шкафы, кровати, комоды и мебель для дома. В объявлении заявлена рассрочка без банка.",
    address:"Назрань, территория рынка «Фабрика»", phone:"+7 926 380-61-72",
    contact:"https://www.instagram.com/mebvaynax06/", social:"@Mebvaynax06", preferredChannel:"instagram",
    sourceUrl:"https://ginfo.berkat.ru/mebel/dlja-spalnoi",
    sourceName:"Berkat · объявление ID 6996927 · снимок страницы от 01.08.2026",
    status:"Найден", installment:"Заявлена продавцом",
    installmentDetails:"В объявлении заявлена рассрочка без банка. Условия, договор, конечная цена и ответственность за просрочку не проверены.",
    commission:"", sharia:"Не проверено",
    notes:"Перспективный кандидат для повторных продаж мебели. Подтвердить актуальность магазина и рекламное предложение.",
    createdAt:"2026-12-24", listingDate:"01.08.2026", sourceId:"berkat"
  },
  {
    id:"berkat-muhammadmebel", name:"MuhammadMebel", category:"Мебель", sellerType:"Производитель",
    region:"Ингушетия", city:"Сунжа", products:"Изготовление мебели на заказ; в объявлении указано, что делают мебель по индивидуальным размерам и публикуют ассортимент в Instagram.",
    address:"Сунжа — точный адрес уточнить", phone:"+7 988 804-25-03",
    contact:"https://www.instagram.com/mebel.ing_muhammad/", social:"@mebel.ing_muhammad",
    sourceUrl:"https://m.berkat.ru/mebel",
    sourceName:"Berkat · категория «Мебель» · объявление ID 6926816 · снимок страницы от 11.09.2026",
    status:"Найден", installment:"Не проверено", installmentDetails:"В найденном тексте условия рассрочки не указаны. Уточнить у продавца.",
    commission:"", sharia:"Не проверено",
    notes:"Публичное объявление о мебели на заказ. Уточнить, какой контакт предпочитает продавец, и спросить разрешение на партнёрское предложение.",
    createdAt:"2026-12-24", listingDate:"11.09.2026", sourceId:"berkat"
  },
  {
    id:"berkat-gates-maker", name:"Оцинкованные ворота на заказ", category:"Ворота и двери", sellerType:"Производитель",
    region:"Ингушетия", city:"Назрань", products:"Изготовление оцинкованных ворот; в объявлении упоминаются подбор цвета и дизайна, замер, доставка и установка.",
    address:"Назрань — точный адрес уточнить", phone:"+7 962 637-49-83",
    contact:"", social:"",
    sourceUrl:"https://ginfo.berkat.ru/stroitelstvo-remont/prochie-uslugi-po-remontu",
    sourceName:"Berkat · объявление ID 7077915 · снимок страницы от 21.09.2026",
    status:"Найден", installment:"Не проверено", installmentDetails:"В объявлении условия рассрочки не указаны.",
    commission:"", sharia:"Не проверено",
    notes:"Производитель/установщик ворот. Уточнить, продолжает ли работать, кто выполняет работы и возможна ли комиссия за приведённого клиента.",
    createdAt:"2026-12-24", listingDate:"21.09.2026", sourceId:"berkat"
  },
  {
    id:"berkat-gates-used", name:"Продажа ворот с калиткой (б/у)", category:"Ворота и двери", sellerType:"Частное объявление",
    region:"Ингушетия", city:"Назрань", products:"Ворота с калиткой, бывшие в употреблении; в объявлении указаны размеры и цена 15 000 ₽.",
    address:"Назрань — точный адрес уточнить", phone:"", contact:"", social:"",
    sourceUrl:"https://acceso24.berkat.ru/stroitelstvo-remont/zhelezo?page=2",
    sourceName:"Berkat · объявление ID 6955253 · снимок страницы от 08.07.2026",
    status:"Найден", installment:"Не проверено", installmentDetails:"Частная разовая продажа; рассрочка не подтверждена.",
    commission:"", sharia:"Не проверено",
    notes:"Частное разовое объявление, а не подтверждённый магазин. Перед обращением проверить, что объявление ещё активно; не сохранять контакт до открытия оригинала.",
    createdAt:"2026-12-24", listingDate:"08.07.2026", sourceId:"berkat"
  },
  {
    id:"berkat-metal-gates-seller", name:"Продажа ворот", category:"Ворота и двери", sellerType:"Частное объявление",
    region:"Ингушетия", city:"Назрань", products:"Продажа металлических ворот; в объявлении указана цена 17 000 ₽ и возможность торга.",
    address:"Назрань — точный адрес уточнить", phone:"+7 988 814-90-27", contact:"", social:"",
    sourceUrl:"https://acceso24.berkat.ru/stroitelstvo-remont/zhelezo?page=2",
    sourceName:"Berkat · объявление ID 6985244 · снимок страницы от 25.07.2026",
    status:"Найден", installment:"Не проверено", installmentDetails:"Разовая продажа, рассрочка не подтверждена.",
    commission:"", sharia:"Не проверено",
    notes:"Частное объявление, не подтверждённый магазин. Дата старая; сначала проверить активность и возможность партнёрства.",
    createdAt:"2026-12-24", listingDate:"25.07.2026", sourceId:"berkat"
  },
  {
    id:"berkat-istore-ing", name:"iStore — ТЦ Алиф Молл", category:"Телефоны и электроника", sellerType:"Магазин",
    region:"Ингушетия", city:"Назрань", products:"iPhone, скупка и обмен старых устройств, оплата картой. В публичной записи заявлена рассрочка без первоначального взноса.",
    address:"Назрань, ТЦ «Алиф Молл», 1 этаж, ул. Х.Б. Муталиева, 17",
    phone:"+7 928 607-06-06", contact:"https://t.me/istorelng", social:"@istorelng", preferredChannel:"telegram",
    sourceUrl:"https://t.me/s/berkat_mobi?before=3752",
    sourceName:"Беркат Моби · публичный пост о продавце iStore",
    status:"Найден", installment:"Заявлена продавцом",
    installmentDetails:"В публичном посте заявлена рассрочка без взноса на iPhone. Договор, конечная цена, кредитор/продавец и условия просрочки не проверены.",
    commission:"", sharia:"Не проверено",
    notes:"Адрес ТЦ подтверждён отдельно. Уточнить, какой именно магазин на 1 этаже, актуальность контакта и условия сотрудничества. Для первого контакта предпочесть Telegram.",
    createdAt:"2026-12-24", listingDate:"Дата поста в индексе не указана", sourceId:"berkatmobi"
  },
  {
    id:"berkat-ing-store", name:"Ing Store", category:"Телефоны и электроника", sellerType:"Магазин",
    region:"Ингушетия", city:"Не подтверждён", products:"В публичном посте заявлена продажа техники Apple; перечислены iPhone 11, 12, 13 и AirPods. Цены в посте требуют повторной проверки.",
    address:"Не подтверждён", phone:"", contact:"https://t.me/manager_ing_store", social:"@manager_ing_store", preferredChannel:"telegram",
    sourceUrl:"https://t.me/ing_store1",
    sourceName:"Публичный Telegram-канал Ing Store, ссылка из Беркат Моби",
    status:"Найден", installment:"Не проверено",
    installmentDetails:"В доступном тексте конкретные условия рассрочки не подтверждены.",
    commission:"", sharia:"Не проверено",
    notes:"Проверить, работает ли магазин в Ингушетии, город, ассортимент, актуальные цены и контакт менеджера.",
    createdAt:"2026-12-24", listingDate:"Снимок публичного поста за последний месяц; точная дата не указана", sourceId:"berkatmobi"
  },
  {
    id:"berkat-kurbanov-opt", name:"Kurbanov__opt", category:"Детские товары", sellerType:"Оптовый поставщик",
    region:"Дагестан", city:"Хасавюрт", products:"Оптовая детская одежда; в публичном посте заявлены поставки из Китая и Турции.",
    address:"Хасавюрт, Красный рынок, магазин № 81–82", phone:"+7 906 448-29-12",
    contact:"https://www.instagram.com/kurbanov__opt/", social:"@kurbanov__opt", preferredChannel:"whatsapp",
    sourceUrl:"https://t.me/s/berkat_mobi?before=4158",
    sourceName:"Беркат Моби · публичный пост о Kurbanov__opt",
    status:"Найден", installment:"Не проверено",
    installmentDetails:"Условия рассрочки в доступной публикации не указаны.",
    commission:"", sharia:"Не проверено",
    notes:"Публичный деловой WhatsApp, Instagram и Telegram-группа указаны в посте. Проверить актуальность адреса, оптовые условия и согласие на комиссионное сотрудничество.",
    createdAt:"2026-12-24", listingDate:"Снимок публичного поста за последний месяц; точная дата не указана", sourceId:"berkatmobi"
  },
  {
    id:"berkat-shawl-seller", name:"Продажа шалей и платков", category:"Одежда", sellerType:"Частное объявление",
    region:"Ингушетия", city:"Плиево", products:"Старинные шали с бахромой и большие шерстяные платки; в публичной публикации указано наличие и доставка по Ингушетии.",
    address:"Плиево — точный адрес уточнить", phone:"+7 928 315-43-95",
    contact:"", social:"", preferredChannel:"whatsapp",
    sourceUrl:"https://t.me/s/berkat_mobi?before=3752",
    sourceName:"Беркат Моби · публичный пост с предложением шалей и платков",
    status:"Найден", installment:"Не проверено",
    installmentDetails:"Условия рассрочки не указаны.",
    commission:"", sharia:"Не проверено",
    notes:"Похоже на частное предложение, а не магазин. WhatsApp-ссылка опубликована самим продавцом. Сначала уточнить, готов ли продавец сотрудничать на комиссионной основе.",
    createdAt:"2026-12-24", listingDate:"Снимок публичного поста за последний месяц; точная дата не указана", sourceId:"berkatmobi"
  },
  {
    id:"berkat-iphone-private", name:"Продажа iPhone 12", category:"Телефоны и электроника", sellerType:"Частное объявление",
    region:"Ингушетия", city:"Назрань", products:"iPhone 12 64 GB, состояние и комплект указаны в объявлении; цена в выдаче 9 000 ₽.",
    address:"Назрань — точный адрес уточнить", phone:"", contact:"", social:"",
    sourceUrl:"https://m.berkat.ru/telefony",
    sourceName:"Berkat · категория «Телефоны» · объявление ID 7099468 · снимок страницы от 06.10.2026",
    status:"Найден", installment:"Не проверено", installmentDetails:"Частное объявление. Условия оплаты уточнить у продавца.",
    commission:"", sharia:"Не проверено",
    notes:"Разовая частная продажа; активность не подтверждена. Сначала открыть объявление и общаться внутри площадки.",
    createdAt:"2026-12-24", listingDate:"06.10.2026", sourceId:"berkat"
  }
];
