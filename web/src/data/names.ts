interface NameSet {
  m: string[]
  f: string[]
  last: string[]
  /** фамилия меняется по полу (славянские и тюркские) */
  gendered?: boolean
  /** фамилия пишется перед именем */
  lastFirst?: boolean
}

export const NAMES: Record<string, NameSet> = {
  indian: {
    m: ['Arjun', 'Rahul', 'Deepak', 'Vikram', 'Aarav', 'Rohan', 'Amit', 'Sanjay', 'Ravi', 'Karan'],
    f: ['Priya', 'Ananya', 'Kajal', 'Pooja', 'Sunita', 'Aisha', 'Kavya', 'Meera', 'Neha', 'Lakshmi'],
    last: ['Sharma', 'Singh', 'Kumar', 'Patel', 'Yadav', 'Gupta', 'Reddy', 'Das', 'Nair', 'Saxena', 'Ram', 'Iyer'],
  },
  chinese: {
    m: ['Wei', 'Hao', 'Jun', 'Ming', 'Lei', 'Yang', 'Chen', 'Bo', 'Tao', 'Zhiwei'],
    f: ['Mei', 'Li', 'Xiu', 'Fang', 'Jing', 'Yan', 'Ling', 'Hui', 'Xin', 'Yue'],
    last: ['Wang', 'Li', 'Zhang', 'Liu', 'Chen', 'Yang', 'Huang', 'Zhao', 'Wu', 'Zhou'],
    lastFirst: true,
  },
  nigerian: {
    m: ['Chinedu', 'Emeka', 'Oluwaseun', 'Ibrahim', 'Musa', 'Tunde', 'Obinna', 'Aliyu', 'Femi', 'Ikenna'],
    f: ['Ngozi', 'Amaka', 'Funmilayo', 'Aisha', 'Zainab', 'Chioma', 'Folake', 'Halima', 'Adaeze', 'Bisi'],
    last: ['Okafor', 'Adeyemi', 'Bello', 'Okonkwo', 'Abubakar', 'Eze', 'Ogunleye', 'Usman', 'Nwosu', 'Balogun'],
  },
  pakistani: {
    m: ['Ali', 'Ahmed', 'Hassan', 'Bilal', 'Usman', 'Hamza', 'Imran', 'Faisal', 'Zain', 'Asad'],
    f: ['Areeba', 'Fatima', 'Ayesha', 'Sana', 'Hira', 'Maryam', 'Zara', 'Mahnoor', 'Iqra', 'Nadia'],
    last: ['Khan', 'Shah', 'Malik', 'Qureshi', 'Butt', 'Chaudhry', 'Raza', 'Hussain', 'Siddiqui', 'Mirza'],
  },
  indonesian: {
    m: ['Budi', 'Agus', 'Rizky', 'Dimas', 'Andi', 'Fajar', 'Joko', 'Bayu', 'Hendra', 'Arif'],
    f: ['Siti', 'Dewi', 'Putri', 'Ayu', 'Rina', 'Indah', 'Sri', 'Wulan', 'Nur', 'Fitri'],
    last: ['Santoso', 'Wijaya', 'Saputra', 'Hidayat', 'Kusuma', 'Pratama', 'Setiawan', 'Nugroho', 'Lestari', 'Siregar'],
  },
  francophone: {
    m: ['Jean', 'Patrick', 'Didier', 'Serge', 'Christian', 'Junior', 'Emmanuel', 'Yves', 'Arsène', 'Moïse'],
    f: ['Grâce', 'Marie', 'Esther', 'Chantal', 'Aminata', 'Josiane', 'Clarisse', 'Nadège', 'Béatrice', 'Ruth'],
    last: ['Kabila', 'Mbala', 'Kouassi', 'Ngoma', 'Tshibanda', 'Mukendi', 'Konan', 'Fotso', 'Nkemelu', 'Ilunga'],
  },
  ethiopian: {
    m: ['Abebe', 'Dawit', 'Tesfaye', 'Yohannes', 'Getachew', 'Bereket', 'Mulugeta', 'Haile', 'Kebede', 'Solomon'],
    f: ['Frehiwot', 'Hirut', 'Selam', 'Tigist', 'Meron', 'Bethlehem', 'Almaz', 'Saba', 'Mekdes', 'Liya'],
    last: ['Amanuel', 'Tadesse', 'Bekele', 'Girma', 'Alemu', 'Mengistu', 'Wolde', 'Assefa', 'Desta', 'Hailu'],
  },
  english: {
    m: ['James', 'Liam', 'Noah', 'Ethan', 'Oliver', 'Michael', 'Daniel', 'Jack', 'Lucas', 'Henry'],
    f: ['Emma', 'Olivia', 'Ava', 'Sophia', 'Emily', 'Grace', 'Chloe', 'Mia', 'Charlotte', 'Lily'],
    last: ['Smith', 'Johnson', 'Brown', 'Williams', 'Taylor', 'Miller', 'Davis', 'Wilson', 'Clark', 'Walker'],
  },
  bengali: {
    m: ['Rahim', 'Karim', 'Tanvir', 'Shakib', 'Arif', 'Sabbir', 'Nayeem', 'Rafiq', 'Imran', 'Jahid'],
    f: ['Fatema', 'Nusrat', 'Sumaiya', 'Rupa', 'Taslima', 'Moushumi', 'Shirin', 'Sadia', 'Ruksana', 'Mim'],
    last: ['Hossain', 'Rahman', 'Islam', 'Ahmed', 'Akter', 'Chowdhury', 'Uddin', 'Sarker', 'Begum', 'Mia'],
  },
  portuguese: {
    m: ['João', 'Pedro', 'Lucas', 'Gabriel', 'Enzo', 'Matheus', 'Rafael', 'Thiago', 'Gustavo', 'Bruno'],
    f: ['Ana', 'Maria', 'Júlia', 'Beatriz', 'Larissa', 'Camila', 'Fernanda', 'Letícia', 'Mariana', 'Gabriela'],
    last: ['Silva', 'Santos', 'Oliveira', 'Souza', 'Pereira', 'Costa', 'Nunes', 'Almeida', 'Ferreira', 'Rodrigues'],
  },
  arabic: {
    m: ['Mohamed', 'Ahmed', 'Omar', 'Youssef', 'Khaled', 'Mahmoud', 'Hassan', 'Abdullah', 'Tariq', 'Karim'],
    f: ['Fatima', 'Aya', 'Mariam', 'Nour', 'Malak', 'Salma', 'Layla', 'Huda', 'Rania', 'Yasmin'],
    last: ['Mahmoud', 'Hassan', 'Ali', 'Ibrahim', 'Suleiman', 'Abdelrahman', 'Saleh', 'Mustafa', 'Al-Amin', 'Haddad'],
  },
  filipino: {
    m: ['Jose', 'Mark', 'John Paul', 'Christian', 'Angelo', 'Paolo', 'Rommel', 'Carlo', 'Joshua', 'Miguel'],
    f: ['Gemma', 'Maria', 'Jasmine', 'Angelica', 'Kristine', 'Princess', 'Rowena', 'Joy', 'Mae', 'Bea'],
    last: ['Santos', 'Reyes', 'Cruz', 'Bautista', 'Rivera', 'Garcia', 'Mendoza', 'Dela Cruz', 'Aquino', 'Villanueva'],
  },
  swahili: {
    m: ['Baraka', 'Juma', 'Daudi', 'Hamisi', 'Brian', 'Kevin', 'Otieno', 'Mwangi', 'Kato', 'Emmanuel'],
    f: ['Neema', 'Amani', 'Zawadi', 'Rehema', 'Faith', 'Mercy', 'Wanjiru', 'Achieng', 'Nakato', 'Aisha'],
    last: ['Mwangi', 'Otieno', 'Mushi', 'Kamau', 'Okello', 'Nyerere', 'Mbwana', 'Kiprono', 'Ssempa', 'Wafula'],
  },
  hispanic: {
    m: ['José', 'Juan', 'Luis', 'Carlos', 'Diego', 'Santiago', 'Mateo', 'Miguel', 'Alejandro', 'Manuel'],
    f: ['María', 'Sofía', 'Valentina', 'Camila', 'Lucía', 'Isabella', 'Daniela', 'Gabriela', 'Paula', 'Elena'],
    last: ['García', 'Rodríguez', 'Martínez', 'Hernández', 'López', 'González', 'Pérez', 'Sánchez', 'Ramírez', 'Vega'],
  },
  afghan: {
    m: ['Nasir', 'Ahmad', 'Mohammad', 'Farid', 'Karim', 'Hamid', 'Wahid', 'Jawad', 'Rahim', 'Sami'],
    f: ['Lida', 'Mariam', 'Zahra', 'Fatima', 'Shabnam', 'Parwana', 'Nazanin', 'Laila', 'Sima', 'Freshta'],
    last: ['Safi', 'Mohammadi', 'Ahmadzai', 'Popal', 'Rahimi', 'Hakimi', 'Sultani', 'Noori', 'Karimi', 'Stanikzai'],
  },
  lusophone_africa: {
    m: ['Tomás', 'António', 'Manuel', 'Domingos', 'Paulo', 'Fernando', 'Joaquim', 'Alberto', 'Celso', 'Francisco'],
    f: ['Marta', 'Ana', 'Benedita', 'Esperança', 'Joana', 'Luísa', 'Rosa', 'Teresa', 'Margarida', 'Isabel'],
    last: ['dos Santos', 'Pinto', 'Lopes', 'Machava', 'Cossa', 'Mabunda', 'Neto', 'Fernandes', 'Sitoe', 'Gomes'],
  },
  hausa: {
    m: ['Abdou', 'Issoufou', 'Moussa', 'Hamidou', 'Salifou', 'Boubacar', 'Ibrahim', 'Souley', 'Idrissa', 'Mahamadou'],
    f: ['Hadiza', 'Mariama', 'Zeinabou', 'Rabi', 'Hawa', 'Fati', 'Aïchatou', 'Safiya', 'Balkissa', 'Ramatou'],
    last: ['Issa', 'Moussa', 'Abdou', 'Garba', 'Sani', 'Hamani', 'Maïga', 'Ousmane', 'Saidou', 'Yacouba'],
  },
  vietnamese: {
    m: ['Minh', 'Huy', 'Tuấn', 'Nam', 'Đức', 'Long', 'Khoa', 'Phúc', 'Quang', 'Bảo'],
    f: ['Linh', 'Lan', 'Hương', 'Mai', 'Trang', 'Ngọc', 'Thảo', 'Hà', 'Vy', 'Anh'],
    last: ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Vũ', 'Đặng', 'Bùi', 'Đỗ', 'Ngô'],
    lastFirst: true,
  },
  russian: {
    m: ['Иван', 'Михаил', 'Александр', 'Дмитрий', 'Максим', 'Артём', 'Сергей', 'Никита', 'Андрей', 'Егор'],
    f: ['Анна', 'Мария', 'София', 'Елена', 'Ольга', 'Дарья', 'Анастасия', 'Полина', 'Екатерина', 'Алиса'],
    last: ['Иванов', 'Смирнов', 'Кузнецов', 'Попов', 'Волков', 'Соколов', 'Морозов', 'Лебедев', 'Новиков', 'Орлов'],
    gendered: true,
  },
  ukrainian: {
    m: ['Олександр', 'Андрій', 'Тарас', 'Богдан', 'Дмитро', 'Максим', 'Остап', 'Сергій', 'Назар', 'Іван'],
    f: ['Олена', 'Оксана', 'Наталія', 'Ірина', 'Соломія', 'Марія', 'Дарина', 'Анна', 'Христина', 'Юлія'],
    last: ['Шевченко', 'Коваленко', 'Бондаренко', 'Ткаченко', 'Кравченко', 'Мельник', 'Бойко', 'Савчук', 'Лисенко', 'Гончар'],
  },
  kazakh: {
    m: ['Нурлан', 'Ерлан', 'Арман', 'Данияр', 'Асхат', 'Алихан', 'Ержан', 'Тимур', 'Бауыржан', 'Санжар'],
    f: ['Айгерим', 'Динара', 'Аружан', 'Жанар', 'Мадина', 'Асель', 'Гульнара', 'Камила', 'Айым', 'Томирис'],
    last: ['Ахметов', 'Сериков', 'Жумабаев', 'Нурланов', 'Касымов', 'Абдрахманов', 'Есенов', 'Исмаилов', 'Сулейменов', 'Темиров'],
    gendered: true,
  },
  uzbek: {
    m: ['Азиз', 'Бобур', 'Жасур', 'Улугбек', 'Шерзод', 'Фаррух', 'Отабек', 'Дилшод', 'Санжар', 'Рустам'],
    f: ['Дилноза', 'Нигора', 'Мадина', 'Гулнора', 'Шахноза', 'Зарина', 'Малика', 'Феруза', 'Севара', 'Нилуфар'],
    last: ['Каримов', 'Юсупов', 'Рахимов', 'Алиев', 'Турсунов', 'Абдуллаев', 'Хасанов', 'Назаров', 'Исмоилов', 'Мирзаев'],
    gendered: true,
  },
  persian: {
    m: ['Reza', 'Ali', 'Amir', 'Hossein', 'Mehdi', 'Arash', 'Dariush', 'Kian', 'Saeed', 'Parsa'],
    f: ['Zahra', 'Maryam', 'Fatemeh', 'Narges', 'Shirin', 'Parisa', 'Leila', 'Sara', 'Niloufar', 'Yasaman'],
    last: ['Hosseini', 'Mohammadi', 'Rezaei', 'Ahmadi', 'Karimi', 'Moradi', 'Jafari', 'Sadeghi', 'Rahimi', 'Tehrani'],
  },
  japanese: {
    m: ['Haruto', 'Sota', 'Ren', 'Yuto', 'Hiroshi', 'Takumi', 'Kenta', 'Daiki', 'Riku', 'Sho'],
    f: ['Yui', 'Hina', 'Sakura', 'Aoi', 'Yuki', 'Mei', 'Rin', 'Haruka', 'Mio', 'Akari'],
    last: ['Sato', 'Suzuki', 'Takahashi', 'Tanaka', 'Watanabe', 'Ito', 'Yamamoto', 'Nakamura', 'Kobayashi', 'Kato'],
    lastFirst: true,
  },
  turkish: {
    m: ['Mehmet', 'Mustafa', 'Ahmet', 'Emre', 'Yusuf', 'Burak', 'Can', 'Kerem', 'Eymen', 'Ömer'],
    f: ['Zeynep', 'Elif', 'Ayşe', 'Fatma', 'Defne', 'Ecrin', 'Merve', 'Esra', 'Asel', 'Selin'],
    last: ['Yılmaz', 'Kaya', 'Demir', 'Şahin', 'Çelik', 'Yıldız', 'Aydın', 'Öztürk', 'Arslan', 'Doğan'],
  },
  german: {
    m: ['Lukas', 'Leon', 'Finn', 'Paul', 'Jonas', 'Felix', 'Maximilian', 'Elias', 'Ben', 'Moritz'],
    f: ['Mia', 'Emma', 'Hannah', 'Sophie', 'Lena', 'Lea', 'Marie', 'Anna', 'Clara', 'Johanna'],
    last: ['Müller', 'Schmidt', 'Schneider', 'Fischer', 'Weber', 'Meyer', 'Wagner', 'Becker', 'Hoffmann', 'Koch'],
  },
  french: {
    m: ['Gabriel', 'Louis', 'Raphaël', 'Jules', 'Hugo', 'Arthur', 'Lucas', 'Adam', 'Théo', 'Nathan'],
    f: ['Louise', 'Jade', 'Emma', 'Alice', 'Chloé', 'Inès', 'Léa', 'Manon', 'Camille', 'Zoé'],
    last: ['Martin', 'Bernard', 'Dubois', 'Thomas', 'Robert', 'Richard', 'Petit', 'Durand', 'Leroy', 'Moreau'],
  },
  sahel: {
    m: ['Modibo', 'Amadou', 'Seydou', 'Oumar', 'Bakary', 'Souleymane', 'Adama', 'Issa', 'Moussa', 'Drissa'],
    f: ['Aïssata', 'Fatoumata', 'Mariam', 'Awa', 'Kadiatou', 'Oumou', 'Rokia', 'Salimata', 'Djeneba', 'Assétou'],
    last: ['Ouédraogo', 'Traoré', 'Keïta', 'Coulibaly', 'Diarra', 'Kanté', 'Sangaré', 'Konaté', 'Sawadogo', 'Diallo'],
  },
  ghanaian: {
    m: ['Kwame', 'Kofi', 'Kwabena', 'Yaw', 'Kojo', 'Kwaku', 'Nana', 'Kwesi', 'Fiifi', 'Ebo'],
    f: ['Ama', 'Akosua', 'Abena', 'Adwoa', 'Efua', 'Yaa', 'Esi', 'Afia', 'Akua', 'Adjoa'],
    last: ['Mensah', 'Owusu', 'Boateng', 'Asante', 'Osei', 'Appiah', 'Addo', 'Agyeman', 'Darko', 'Quaye'],
  },
  burmese: {
    m: ['Aung', 'Kyaw', 'Min', 'Zaw', 'Htet', 'Thant', 'Ye', 'Naing', 'Soe', 'Thura'],
    f: ['Su', 'Thandar', 'Hnin', 'Ei', 'Phyu', 'Nandar', 'Khin', 'May', 'Thiri', 'Wai'],
    last: ['Myint', 'Win', 'Htun', 'Oo', 'Lwin', 'Aung', 'Naing', 'Kyaw', 'Thein', 'Zaw'],
  },
  south_african: {
    m: ['Sipho', 'Thabo', 'Bongani', 'Lwazi', 'Mandla', 'Pieter', 'Themba', 'Kagiso', 'Johan', 'Lethabo'],
    f: ['Nomsa', 'Thandiwe', 'Lerato', 'Zanele', 'Palesa', 'Naledi', 'Ayanda', 'Busisiwe', 'Anika', 'Refilwe'],
    last: ['Nkosi', 'Dlamini', 'Ndlovu', 'Khumalo', 'Mokoena', 'Botha', 'van der Merwe', 'Zulu', 'Mthembu', 'Molefe'],
  },
  maghreb: {
    m: ['Mohamed', 'Yassine', 'Amine', 'Karim', 'Rachid', 'Mehdi', 'Ilyes', 'Anas', 'Hamza', 'Nabil'],
    f: ['Amira', 'Imane', 'Salma', 'Meriem', 'Khadija', 'Sarah', 'Nour', 'Yasmine', 'Lina', 'Houda'],
    last: ['Benali', 'El Amrani', 'Bouzid', 'Haddad', 'Benjelloun', 'Cherif', 'Mansouri', 'Belkacem', 'Alaoui', 'Saidi'],
  },
  thai: {
    m: ['Somchai', 'Anan', 'Krit', 'Narong', 'Prasert', 'Thanakorn', 'Chaiya', 'Wichai', 'Pakorn', 'Nattapong'],
    f: ['Somsri', 'Malee', 'Siriporn', 'Kanya', 'Ploy', 'Nicha', 'Pim', 'Ratana', 'Achara', 'Duangjai'],
    last: ['Saetang', 'Srisuk', 'Wongsa', 'Chaiyaporn', 'Rattanakorn', 'Boonmee', 'Kittisak', 'Thongchai', 'Suksawat', 'Phromma'],
  },
  korean: {
    m: ['Min-jun', 'Seo-jun', 'Ji-ho', 'Do-yun', 'Ha-jun', 'Joon-ho', 'Hyun-woo', 'Sung-min', 'Tae-yang', 'Jae-won'],
    f: ['Seo-yeon', 'Ji-woo', 'Ha-eun', 'Min-seo', 'Soo-ah', 'Ye-jin', 'Ji-yoon', 'Eun-ji', 'Da-eun', 'Yu-na'],
    last: ['Kim', 'Lee', 'Park', 'Choi', 'Jung', 'Kang', 'Cho', 'Yoon', 'Jang', 'Lim'],
    lastFirst: true,
  },
  italian: {
    m: ['Leonardo', 'Francesco', 'Alessandro', 'Lorenzo', 'Mattia', 'Andrea', 'Gabriele', 'Riccardo', 'Tommaso', 'Marco'],
    f: ['Sofia', 'Giulia', 'Aurora', 'Alice', 'Ginevra', 'Emma', 'Giorgia', 'Chiara', 'Beatrice', 'Martina'],
    last: ['Rossi', 'Russo', 'Ferrari', 'Esposito', 'Bianchi', 'Romano', 'Colombo', 'Ricci', 'Marino', 'Greco'],
  },
  polish: {
    m: ['Jakub', 'Antoni', 'Szymon', 'Jan', 'Filip', 'Kacper', 'Michał', 'Piotr', 'Tomasz', 'Wojciech'],
    f: ['Zuzanna', 'Julia', 'Maja', 'Hanna', 'Zofia', 'Agnieszka', 'Katarzyna', 'Magdalena', 'Natalia', 'Ewa'],
    last: ['Nowak', 'Kowalski', 'Wiśniewski', 'Wójcik', 'Kowalczyk', 'Kamiński', 'Lewandowski', 'Zieliński', 'Szymański', 'Woźniak'],
    gendered: true,
  },
  nepali: {
    m: ['Ram', 'Sagar', 'Bikash', 'Suman', 'Prakash', 'Anil', 'Dipesh', 'Rajan', 'Nabin', 'Kiran'],
    f: ['Sita', 'Gita', 'Sarita', 'Anjali', 'Puja', 'Sunita', 'Rita', 'Kamala', 'Sabina', 'Asmita'],
    last: ['Shrestha', 'Gurung', 'Tamang', 'Thapa', 'Magar', 'Rai', 'Adhikari', 'Karki', 'Bhattarai', 'Poudel'],
  },
  somali: {
    m: ['Abdi', 'Mohamed', 'Ahmed', 'Hassan', 'Abdirahman', 'Omar', 'Yusuf', 'Ali', 'Mahad', 'Farah'],
    f: ['Hodan', 'Amina', 'Fadumo', 'Hawa', 'Sahra', 'Ifrah', 'Nimco', 'Ayan', 'Deeqa', 'Maryan'],
    last: ['Warsame', 'Farah', 'Hussein', 'Abdullahi', 'Jama', 'Osman', 'Aden', 'Hassan', 'Ali', 'Mohamud'],
  },
  malagasy: {
    m: ['Hery', 'Rivo', 'Fidy', 'Tiana', 'Andry', 'Mamy', 'Haja', 'Faly', 'Toky', 'Nirina'],
    f: ['Voahirana', 'Lalao', 'Hanta', 'Fara', 'Miora', 'Soa', 'Nomena', 'Tsiry', 'Volana', 'Haingo'],
    last: ['Rakoto', 'Rasoa', 'Randria', 'Rabe', 'Razafy', 'Andriana', 'Ravelo', 'Rajaona', 'Rakotomalala', 'Ratsimba'],
  },
  israeli: {
    m: ['David', 'Noam', 'Yosef', 'Ariel', 'Itai', 'Eitan', 'Omer', 'Amit', 'Yonatan', 'Daniel'],
    f: ['Noa', 'Tamar', 'Maya', 'Shira', 'Yael', 'Avigail', 'Michal', 'Talia', 'Adi', 'Lior'],
    last: ['Cohen', 'Levi', 'Mizrahi', 'Peretz', 'Biton', 'Friedman', 'Avraham', 'Katz', 'Azoulay', 'Shapiro'],
  },
}

function feminize(set: string, last: string): string {
  if (set === 'polish') return last.replace(/ski$/, 'ska').replace(/cki$/, 'cka')
  if (/(ов|ев|ин)$/.test(last)) return last + 'а'
  return last
}

export function pickName(setKey: string, sex: 'M' | 'F', rnd: () => number) {
  const set = NAMES[setKey] ?? NAMES.english
  const pick = (arr: string[]) => arr[Math.floor(rnd() * arr.length)]
  const first = pick(sex === 'M' ? set.m : set.f)
  let last = pick(set.last)
  if (set.gendered && sex === 'F') last = feminize(setKey, last)
  const full = set.lastFirst ? `${last} ${first}` : `${first} ${last}`
  return { first, last, full }
}

export function pickFirst(setKey: string, sex: 'M' | 'F', rnd: () => number) {
  const set = NAMES[setKey] ?? NAMES.english
  const arr = sex === 'M' ? set.m : set.f
  return arr[Math.floor(rnd() * arr.length)]
}

export function familyName(setKey: string, last: string, sex: 'M' | 'F') {
  const set = NAMES[setKey] ?? NAMES.english
  if (set.gendered && sex === 'F') return feminize(setKey, last)
  if (set.gendered && sex === 'M') return last.replace(/(ова|ева|ина)$/, (m) => m.slice(0, -1))
  return last
}

export function joinName(setKey: string, first: string, last: string) {
  const set = NAMES[setKey] ?? NAMES.english
  return set.lastFirst ? `${last} ${first}` : `${first} ${last}`
}
