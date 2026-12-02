-- Notizie Salute: curated tips and in-depth articles, plus each person's saved and read items.
-- Live news is not stored: it is read from public RSS feeds at request time (see app/(app)/notizie/_lib/feeds.ts).

-- ---------------------------------------------------------------------------
-- 1. Curated content (same for everyone). Every row links to a real page of a
--    public health source; title, summary and body are our own Italian summary.
-- ---------------------------------------------------------------------------
create table public.news_curated (
  slug text primary key check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 120),
  kind text not null check (kind in ('consiglio', 'approfondimento')),
  -- Topic codes from app/(app)/notizie/_lib/topics.ts
  topics text[] not null check (cardinality(topics) between 1 and 10),
  title text not null check (char_length(trim(title)) between 1 and 200),
  summary text not null check (char_length(trim(summary)) between 1 and 600),
  -- Articles only: paragraphs separated by a blank line.
  body text check (body is null or char_length(body) <= 8000),
  key_points text[] not null default '{}',
  source_name text not null check (char_length(trim(source_name)) between 1 and 120),
  source_url text not null check (source_url ~ '^https://' and char_length(source_url) <= 2048),
  source_lang text not null default 'it' check (source_lang in ('it', 'en')),
  -- When someone last checked that the link works and the summary still matches it.
  checked_on date not null,
  sort_order smallint not null default 100,
  is_published boolean not null default true,
  created_at timestamptz not null default now()
);

create index news_curated_topics_idx on public.news_curated using gin (topics);

-- Row Level Security: logged-in users can read published content.
-- No insert, update or delete policies: content is managed with migrations or the SQL Editor.
alter table public.news_curated enable row level security;

create policy "Logged-in users can read published curated news"
  on public.news_curated for select
  to authenticated
  using (is_published);

grant select on public.news_curated to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Saved for later ("Da leggere dopo"). A snapshot of title and link is kept,
--    because news disappears from the feeds after a while.
-- ---------------------------------------------------------------------------
create table public.news_saved (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- The article URL, or 'curated:<slug>' for our own tips and articles.
  item_key text not null check (char_length(item_key) between 1 and 2048),
  kind text not null check (kind in ('notizia', 'consiglio', 'approfondimento')),
  title text not null check (char_length(trim(title)) between 1 and 500),
  -- Only http(s) links or pages inside the app's Notizie section.
  url text not null check (url ~ '^(https?://|/notizie/)' and char_length(url) <= 2048),
  source_name text not null check (char_length(trim(source_name)) between 1 and 120),
  lang text not null default 'it' check (lang in ('it', 'en')),
  saved_at timestamptz not null default now(),
  primary key (user_id, item_key)
);

create index news_saved_user_saved_at_idx on public.news_saved (user_id, saved_at desc);

-- Row Level Security: each user can see, add and remove only their own rows.
alter table public.news_saved enable row level security;

create policy "Users can read their own saved news"
  on public.news_saved for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can save news for themselves"
  on public.news_saved for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can remove their own saved news"
  on public.news_saved for delete
  to authenticated
  using ((select auth.uid()) = user_id);

grant select, insert, delete on public.news_saved to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Already read. Only the key is needed.
-- ---------------------------------------------------------------------------
create table public.news_read (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  item_key text not null check (char_length(item_key) between 1 and 2048),
  read_at timestamptz not null default now(),
  primary key (user_id, item_key)
);

-- Row Level Security: each user can see, add and remove only their own rows.
alter table public.news_read enable row level security;

create policy "Users can read their own read markers"
  on public.news_read for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can mark news as read for themselves"
  on public.news_read for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can remove their own read markers"
  on public.news_read for delete
  to authenticated
  using ((select auth.uid()) = user_id);

grant select, insert, delete on public.news_read to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Seed: curated content. Sources checked on 1 December 2026:
--    ISSalute (Istituto Superiore di Sanità) and WHO fact sheets.
--    To update a row later, write a new migration (update ... where slug = ...).
-- ---------------------------------------------------------------------------
insert into public.news_curated
  (slug, kind, topics, title, summary, body, key_points, source_name, source_url, source_lang, checked_on, sort_order)
values
  ('issalute-diabete-tipo-1', 'approfondimento', array['diabete-tipo-1'], 'Diabete di tipo 1: vivere bene ogni giorno', 'La scheda dell’Istituto Superiore di Sanità spiega che cos’è il diabete di tipo 1 e quali abitudini aiutano a tenerlo sotto controllo.',
   'Nel diabete di tipo 1 il corpo non produce più insulina, l’ormone che fa entrare lo zucchero nelle cellule. Per questo la cura si basa sull’insulina, decisa e seguita dal centro diabetologico insieme al medico di famiglia.

Accanto alla cura contano molto le abitudini di ogni giorno: un’alimentazione equilibrata, con meno grassi, sale e zuccheri e più fibre; il movimento regolare; niente fumo e poco alcol, mai a stomaco vuoto.

La scheda ricorda anche i controlli che proteggono nel tempo occhi, cuore, reni e piedi, e l’importanza di segnalare presto ogni problema al medico e al centro diabetologico.',
   array['Misura la glicemia come indicato nel tuo piano di cura.', 'Tieni sempre con te uno zucchero a rapido assorbimento per i cali di glicemia.', 'Controlla i piedi ogni giorno.', 'Fai regolarmente le visite a occhi, cuore e reni.'],
   'ISSalute', 'https://www.issalute.it/index.php/la-salute-dalla-a-alla-z-menu/d/diabete-di-tipo-1', 'it', date '2026-12-01', 10),
  ('issalute-diabete-tipo-2', 'approfondimento', array['diabete-tipo-2'], 'Diabete di tipo 2: cos’è e come conviverci', 'Che cos’è il diabete di tipo 2, la forma più diffusa, e quali scelte di ogni giorno aiutano a gestirlo: cibo, movimento e controlli.',
   'Il diabete di tipo 2 è la forma più comune di diabete. Il pancreas produce insulina, ma questa non funziona bene oppure le cellule del corpo non rispondono come dovrebbero: così lo zucchero nel sangue sale. È una malattia cronica, che cambia nel tempo.

Le abitudini fanno una grande differenza: preferire cereali integrali, legumi, verdura e frutta; cucinare al forno, alla griglia o al vapore invece di friggere; muoversi almeno 150 minuti alla settimana, cominciando anche solo da una passeggiata al giorno.

La scheda elenca i controlli periodici consigliati: l’emoglobina glicata almeno due volte l’anno, la pressione e l’elettrocardiogramma, gli esami per i reni, i piedi e gli occhi.',
   array['Meno zuccheri, sale e grassi; più fibre.', 'Almeno 150 minuti di movimento moderato alla settimana, più esercizi di forza due volte a settimana.', 'Emoglobina glicata almeno due volte l’anno.', 'Visita agli occhi almeno ogni due anni e controllo completo dei piedi una volta l’anno.'],
   'ISSalute', 'https://www.issalute.it/index.php/la-salute-dalla-a-alla-z-menu/d/diabete-di-tipo-2', 'it', date '2026-12-01', 10),
  ('oms-diabete', 'approfondimento', array['diabete-tipo-1', 'diabete-tipo-2'], 'Diabete: la scheda dell’Organizzazione mondiale della sanità', 'Un quadro del diabete e delle cure di base indicate dall’OMS, con attenzione ai controlli che prevengono le complicanze.',
   'Secondo l’OMS, chi ha il diabete di tipo 1 ha bisogno ogni giorno di insulina per vivere. Per il diabete di tipo 2, oltre alle cure decise dal medico, contano molto il peso, l’alimentazione e il movimento.

La scheda insiste sui controlli regolari: la glicemia, ma anche gli occhi (la retinopatia diabetica può portare alla cecità), i reni e i piedi, dove i danni ai nervi e la cattiva circolazione possono causare ferite difficili da guarire.

L’OMS ricorda anche che nel mondo molte persone con diabete non ricevono ancora le cure di cui avrebbero bisogno, soprattutto nei paesi a reddito basso e medio.',
   array['Almeno 150 minuti alla settimana di attività fisica moderata.', 'Alimentazione sana con pochi zuccheri e pochi grassi saturi; niente fumo.', 'Controlli regolari di occhi, reni e piedi.'],
   'OMS', 'https://www.who.int/news-room/fact-sheets/detail/diabetes', 'en', date '2026-12-01', 20),
  ('oms-pressione-alta', 'approfondimento', array['ipertensione', 'cuore'], 'Pressione alta: cosa sapere e cosa fare', 'La scheda dell’OMS sulla pressione alta: perché spesso non dà sintomi, come si misura e quali abitudini aiutano ad abbassarla.',
   'La pressione alta (ipertensione) spesso non dà alcun disturbo: l’unico modo per sapere se ce l’hai è misurarla. Lo può fare il medico, oppure puoi usare a casa un apparecchio automatico; i valori vanno poi valutati con un professionista.

Lo stile di vita aiuta sia a prevenirla sia a tenerla sotto controllo: più frutta e verdura, meno sale, meno grassi saturi, più movimento e meno tempo seduti, perdere peso se si è in sovrappeso, non fumare e bere poco alcol.

Se il medico ti ha dato una cura, è importante seguirla e non saltare le visite di controllo.',
   array['Misura la pressione regolarmente: spesso è alta senza dare sintomi.', 'Almeno 150 minuti di attività moderata alla settimana ed esercizi di forza due o più giorni.', 'Meno sale, più frutta e verdura, niente fumo, poco alcol.'],
   'OMS', 'https://www.who.int/news-room/fact-sheets/detail/hypertension', 'en', date '2026-12-01', 20),
  ('issalute-infarto', 'approfondimento', array['cuore'], 'Infarto: i fattori di rischio da conoscere', 'La scheda di ISSalute sull’infarto spiega quali abitudini e condizioni aumentano il rischio.',
   'L’infarto avviene quando una parte del cuore non riceve più abbastanza sangue. La scheda di ISSalute elenca i principali fattori di rischio: il fumo, il diabete, il colesterolo alto, la pressione alta, il sovrappeso e l’obesità.

Il fumo mette sotto sforzo il cuore e danneggia le arterie. La pressione alta e la glicemia elevata possono indebolire e rovinare le arterie coronarie, quelle che portano il sangue al cuore.

Molti di questi fattori si possono ridurre con lo stile di vita e tenere sotto controllo con le visite dal medico.',
   array['Fumo, diabete, colesterolo alto, pressione alta e sovrappeso aumentano il rischio.', 'Molti fattori di rischio si possono ridurre cambiando abitudini.'],
   'ISSalute', 'https://www.issalute.it/index.php/la-salute-dalla-a-alla-z-menu/a/attacco-di-cuore', 'it', date '2026-12-01', 10),
  ('oms-cuore-e-circolazione', 'approfondimento', array['cuore', 'ipertensione'], 'Cuore e vasi sanguigni: prevenire e riconoscere i segnali', 'Dall’OMS: le abitudini che proteggono il cuore e i segnali di infarto e ictus per cui chiedere aiuto subito.',
   'Le malattie del cuore e dei vasi sanguigni sono legate in gran parte ad abitudini che si possono cambiare: il fumo, un’alimentazione con troppo sale e poca frutta e verdura, la sedentarietà e l’alcol in eccesso. Conta anche l’inquinamento dell’aria.

Scoprire presto e curare la pressione alta, il diabete e i grassi alti nel sangue aiuta a prevenire infarti e ictus.

Segnali dell’infarto: dolore o fastidio al centro del petto, alle braccia, alla spalla sinistra, alla mascella o alla schiena, con fiato corto, nausea, sudore freddo o pallore. Segnali dell’ictus: debolezza improvvisa di viso, braccio o gamba, spesso da un solo lato; confusione; difficoltà a parlare, a capire, a vedere o a camminare; forte mal di testa senza motivo. In questi casi serve aiuto subito: chiama il 112.',
   array['Niente fumo, meno sale, più frutta e verdura, movimento regolare.', 'Davanti ai segnali di infarto o ictus chiama subito il 112.'],
   'OMS', 'https://www.who.int/news-room/fact-sheets/detail/cardiovascular-diseases-(cvds)', 'en', date '2026-12-01', 20),
  ('oms-demenza', 'approfondimento', array['memoria'], 'Demenza: ridurre il rischio e vivere meglio', 'L’OMS spiega quali fattori di rischio della demenza si possono cambiare e come sostenere chi ne è colpito e chi lo assiste.',
   'Alcuni fattori legati alla demenza si possono modificare: pressione alta, diabete, sovrappeso, depressione, calo della vista e dell’udito, sonno scarso, fumo, alcol, sedentarietà e isolamento sociale.

Per ridurre il rischio l’OMS indica di restare attivi nel corpo e nella mente, mangiare in modo sano, non fumare, limitare l’alcol, frequentare altre persone, tenere sotto controllo pressione, colesterolo e glicemia, e usare l’apparecchio acustico quando serve.

Per chi vive con la demenza aiutano gli hobby, la vita sociale, liste scritte di cose da fare e appuntamenti, e organizzare per tempo chi potrà aiutare nelle decisioni. Chi assiste un familiare ha bisogno di pause regolari e dell’aiuto di parenti, amici e professionisti.',
   array['Movimento, mente attiva e vita sociale proteggono il cervello.', 'Controlla vista e udito: contano anche per la memoria.', 'Chi assiste ha bisogno di pause e di aiuto.'],
   'OMS', 'https://www.who.int/news-room/fact-sheets/detail/dementia', 'en', date '2026-12-01', 20),
  ('issalute-alzheimer', 'approfondimento', array['memoria'], 'Alzheimer: che cos’è', 'La scheda di ISSalute sulla malattia di Alzheimer: chi colpisce, come si manifesta e quali aiuti esistono.',
   'In Italia si stima che le persone con Alzheimer siano circa 600.000. Il principale fattore di rischio è l’età: la malattia colpisce soprattutto dopo i 65 anni.

La scheda descrive anche una fase intermedia, il decadimento cognitivo lieve: problemi di memoria che non impediscono le attività di ogni giorno, ma che vanno seguiti nel tempo.

Tra gli aiuti senza farmaci, la fisioterapia può mantenere le capacità fisiche, ridurre il rischio di cadute e migliorare umore, salute del cuore e sonno.',
   array['L’età è il principale fattore di rischio.', 'Se noti problemi di memoria, parlane con il medico.', 'Movimento e fisioterapia aiutano anche umore e sonno.'],
   'ISSalute', 'https://www.issalute.it/index.php/la-salute-dalla-a-alla-z-menu/a/alzheimer', 'it', date '2026-12-01', 10),
  ('oms-cadute', 'approfondimento', array['ossa-cadute'], 'Cadute: come prevenirle con l’età', 'L’OMS indica cosa funziona per ridurre le cadute nelle persone anziane: esercizio, casa sicura, vista e scarpe.',
   'Con l’età le cadute diventano un rischio importante. Secondo l’OMS gli interventi più utili sono gli esercizi di equilibrio e di forza adattati alla persona; il tai chi è una buona alternativa.

Aiuta anche rendere la casa più sicura, togliendo gli ostacoli e i punti dove si può scivolare, soprattutto per chi è più a rischio.

Conta poi occuparsi di quello che favorisce le cadute: vista debole, scarpe poco sicure, capogiri o pressione che scende quando ci si alza, difficoltà a muoversi. Chiedi al medico se qualche medicina che prendi può aumentare il rischio. Chi è già caduto più volte dovrebbe chiedere una valutazione completa.',
   array['Esercizi di equilibrio e di forza, anche il tai chi.', 'Casa sicura: via ostacoli e punti scivolosi.', 'Vista, scarpe e capogiri: parlane con il medico.'],
   'OMS', 'https://www.who.int/news-room/fact-sheets/detail/falls', 'en', date '2026-12-01', 20),
  ('issalute-osteoporosi', 'approfondimento', array['ossa-cadute'], 'Osteoporosi: ossa più fragili con l’età', 'La scheda di ISSalute sull’osteoporosi: chi colpisce, perché spesso non dà segnali e perché il movimento è importante.',
   'L’osteoporosi rende le ossa più fragili. Diventa più frequente con l’età, soprattutto nelle donne dopo i 55 anni: oltre i 74 anni riguarda quasi una donna su due.

Di solito non dà segnali e spesso si scopre solo dopo una frattura, anche per una caduta banale. Dai 35 anni in poi il rinnovamento delle ossa rallenta, in particolare nelle donne in menopausa.

L’esercizio fisico regolare fa bene alle ossa a ogni età. Sono indicati soprattutto gli esercizi in carico, in cui il peso del corpo è sostenuto dallo scheletro.',
   array['Spesso non dà sintomi fino alla prima frattura.', 'L’esercizio fisico regolare protegge le ossa.', 'Prevenire le cadute aiuta a evitare le fratture.'],
   'ISSalute', 'https://www.issalute.it/index.php/la-salute-dalla-a-alla-z-menu/o/osteoporosi', 'it', date '2026-12-01', 10),
  ('issalute-incidenti-in-casa', 'approfondimento', array['ossa-cadute'], 'Incidenti in casa: conoscerli per evitarli', 'Cadute, ustioni e intossicazioni: la scheda di ISSalute spiega chi è più a rischio in casa e quali sono le cause più comuni.',
   'Gli incidenti domestici sono molto diffusi e colpiscono soprattutto donne, bambini e anziani. I più gravi sono dovuti a cadute, ustioni, intossicazioni e soffocamento.

Tra le cause delle cadute la scheda indica la luce scarsa, i tappetini, i pavimenti bagnati o irregolari, le scale, le sedie e gli sgabelli instabili, gli spigoli e i fili elettrici sul passaggio. Le donne oltre gli 80 anni sono più esposte a cadute gravi, anche per la maggiore fragilità delle ossa.

Alcune medicine possono dare sonnolenza o vista offuscata: è bene saperlo. Chi vive da solo deve poter chiamare aiuto facilmente.',
   array['Buona luce, niente tappetini scivolosi, fili elettrici fuori dal passaggio.', 'In bagno maniglie e superfici antiscivolo.', 'Chi vive da solo deve poter chiamare aiuto.'],
   'ISSalute', 'https://www.issalute.it/index.php/la-salute-dalla-a-alla-z-menu/i/incidenti-domestici', 'it', date '2026-12-01', 10),
  ('oms-vista', 'approfondimento', array['vista'], 'Vista: perché i controlli contano', 'Dall’OMS: perché scoprire presto un problema agli occhi può evitare danni che non si recuperano.',
   'Quasi tutti, nel corso della vita, avranno bisogno di cure per almeno un problema agli occhi. Molti problemi di vista si possono prevenire o curare se si scoprono in tempo, compresi i danni agli occhi causati dal diabete.

Gli occhiali che correggono la vista e l’intervento di cataratta sono tra le cure più efficaci, ma nel mondo molte persone non vi hanno ancora accesso.

Quando la vista è ridotta in modo permanente, la riabilitazione visiva aiuta a usare al meglio le capacità che restano e a continuare a partecipare alla vita di tutti i giorni.',
   array['Visite oculistiche regolari.', 'Con il diabete i controlli agli occhi sono ancora più importanti.', 'Per chi vede poco esiste la riabilitazione visiva.'],
   'OMS', 'https://www.who.int/news-room/fact-sheets/detail/blindness-and-visual-impairment', 'en', date '2026-12-01', 20),
  ('issalute-cecita-e-ipovisione', 'approfondimento', array['vista'], 'Cecità e ipovisione: le cause più frequenti', 'La scheda di ISSalute spiega quali sono le cause più frequenti di perdita della vista in paesi come l’Italia.',
   'Nei paesi industrializzati le cause più frequenti di cecità sono la cataratta, la degenerazione maculare legata all’età, il glaucoma, la retinopatia diabetica, i traumi e il distacco di retina.

Molte di queste condizioni diventano più frequenti con l’età: per questo i controlli dall’oculista sono importanti, soprattutto con il passare degli anni o se si ha il diabete.',
   array['Cataratta, maculopatia, glaucoma e retinopatia diabetica sono le cause più comuni.', 'Controlli oculistici regolari, soprattutto con l’età e con il diabete.'],
   'ISSalute', 'https://www.issalute.it/index.php/la-salute-dalla-a-alla-z-menu/c/cecita-e-ipovisione', 'it', date '2026-12-01', 10),
  ('oms-udito', 'approfondimento', array['udito'], 'Udito: proteggerlo e vivere bene con un calo', 'L’OMS spiega come proteggere l’udito e quali aiuti esistono per chi sente meno: controlli, apparecchi acustici, sottotitoli.',
   'Controllare l’udito è utile soprattutto con l’età o se si lavora nel rumore. Per proteggerlo: abbassare il volume e fare pause dalle cuffie e dai luoghi rumorosi, curare presto le infezioni dell’orecchio e il tappo di cerume, non fumare.

Chi sente meno ha molti aiuti: apparecchi acustici, impianti cocleari e altri dispositivi, con un addestramento all’uso; sottotitoli e avvisi luminosi; la lingua dei segni e la lettura delle labbra.

Anche il sostegno e il counselling aiutano a restare attivi nel lavoro e nella vita sociale.',
   array['Fai controllare l’udito, soprattutto con l’età.', 'Abbassa il volume e fai pause dai rumori forti.', 'Apparecchi acustici e sottotitoli aiutano a restare in contatto con gli altri.'],
   'OMS', 'https://www.who.int/news-room/fact-sheets/detail/deafness-and-hearing-loss', 'en', date '2026-12-01', 20),
  ('oms-bpco', 'approfondimento', array['respiro'], 'BPCO: respirare meglio ogni giorno', 'L’OMS spiega cosa possono fare le persone con broncopneumopatia cronica ostruttiva (BPCO) per stare meglio.',
   'La BPCO è una malattia cronica dei polmoni che rende difficile respirare. Il passo più importante è smettere di fumare: serve anche dopo molti anni di fumo.

Aiuta evitare il fumo passivo e l’aria inquinata, restare attivi e informarsi bene sulla malattia e su come gestirla ogni giorno.

La riabilitazione respiratoria insegna esercizi per respirare meglio e affaticarsi meno. L’OMS indica anche i vaccini contro l’influenza ogni anno, contro la polmonite e contro il COVID-19: chiedi al tuo medico.',
   array['Smettere di fumare è il passo più importante.', 'La riabilitazione respiratoria insegna a respirare meglio.', 'Chiedi al medico dei vaccini contro influenza e polmonite.'],
   'OMS', 'https://www.who.int/news-room/fact-sheets/detail/chronic-obstructive-pulmonary-disease-(copd)', 'en', date '2026-12-01', 20),
  ('issalute-bpco', 'approfondimento', array['respiro'], 'BPCO: che cos’è', 'La scheda di ISSalute sulla broncopneumopatia cronica ostruttiva: i disturbi tipici e la causa principale.',
   'La BPCO comprende alcune malattie dei polmoni, tra cui la bronchite cronica e l’enfisema. Chi ne soffre fa fatica a respirare perché le vie respiratorie si restringono.

I disturbi tipici sono il fiato corto che aumenta con lo sforzo, la tosse persistente con catarro, le infezioni polmonari frequenti, il respiro sibilante e la stanchezza. La difficoltà a respirare può portare anche ansia e depressione.

La causa principale è l’esposizione prolungata a sostanze irritanti, a cominciare dal fumo.',
   array['Fiato corto, tosse con catarro e infezioni frequenti vanno riferiti al medico.', 'Il fumo è la causa principale.'],
   'ISSalute', 'https://www.issalute.it/index.php/la-salute-dalla-a-alla-z-menu/b/bpco-broncopneumopatia-cronica-ostruttiva', 'it', date '2026-12-01', 10),
  ('oms-tumori', 'approfondimento', array['tumori'], 'Tumori: prevenzione e diagnosi precoce', 'L’OMS riassume cosa riduce il rischio di tumore e perché scoprirlo presto fa la differenza.',
   'Una parte dei tumori si può prevenire. L’OMS indica di non fumare, mantenere un peso sano, mangiare molta frutta e verdura, fare attività fisica, limitare o evitare l’alcol, proteggere la pelle dal sole e dalle lampade abbronzanti, e fare i vaccini contro HPV ed epatite B quando sono raccomandati.

Gli screening cercano segni di tumore, o di lesioni che potrebbero diventarlo, prima che compaiano i disturbi: per esempio la mammografia per il seno e il test HPV per il collo dell’utero.

Un tumore scoperto presto risponde meglio alle cure. Per questo è importante conoscere i segnali e rivolgersi presto al medico.',
   array['Niente fumo, poco alcol, peso sano, movimento, frutta e verdura.', 'Gli screening scoprono i tumori prima dei sintomi: chiedi al medico quali fanno per te.', 'Un segnale strano che non passa va riferito presto al medico.'],
   'OMS', 'https://www.who.int/news-room/fact-sheets/detail/cancer', 'en', date '2026-12-01', 20),
  ('oms-depressione', 'approfondimento', array['umore'], 'Depressione: riconoscerla e chiedere aiuto', 'La scheda dell’OMS sulla depressione e i passi che ognuno può fare per stare meglio.',
   'La depressione è diversa dalla tristezza di tutti i giorni: dura a lungo e rende difficili le attività quotidiane. Esistono cure efficaci, ed è importante chiedere aiuto.

Tra i passi utili indicati dall’OMS: continuare a fare le cose che piacevano, restare in contatto con amici e familiari, muoversi regolarmente anche solo con una breve passeggiata, mantenere orari regolari per pasti e sonno, evitare o ridurre l’alcol.

Parlare con una persona di fiducia di come ci si sente aiuta. Il medico di famiglia è un buon primo passo per avere sostegno.',
   array['Parla con qualcuno di cui ti fidi.', 'Movimento, ritmi regolari e meno alcol aiutano.', 'Se pensi di farti del male, chiama subito il 112.'],
   'OMS', 'https://www.who.int/news-room/fact-sheets/detail/depression', 'en', date '2026-12-01', 20),
  ('oms-alimentazione-sana', 'approfondimento', array['alimentazione'], 'Mangiare sano: le indicazioni dell’OMS', 'Quanta frutta e verdura, quanto sale, zucchero e grassi: le indicazioni dell’OMS per un’alimentazione sana negli adulti.',
   'L’OMS consiglia agli adulti almeno 400 grammi al giorno di frutta e verdura e meno di 5 grammi di sale al giorno, circa un cucchiaino. Gli zuccheri liberi (quelli aggiunti e quelli di miele e succhi) dovrebbero restare sotto il 10% delle calorie: con 2.000 calorie al giorno sono circa 50 grammi, e scendere sotto i 25 grammi dà benefici in più.

Per i grassi: non più del 30% delle calorie, con pochi grassi saturi e quasi niente grassi trans, che si trovano spesso in prodotti da forno, fritti e snack confezionati.

In pratica: cuocere a vapore o bollire invece di friggere, usare oli vegetali al posto di burro e strutto, scegliere latticini magri e carni magre, usare meno sale e meno salse salate, e limitare i succhi di frutta, che contengono zuccheri anche senza zucchero aggiunto.',
   array['Almeno 400 g di frutta e verdura al giorno.', 'Meno di 5 g di sale al giorno.', 'Zuccheri liberi sotto i 50 g al giorno, meglio sotto i 25 g.'],
   'OMS', 'https://www.who.int/news-room/fact-sheets/detail/healthy-diet', 'en', date '2026-12-01', 20),
  ('issalute-attivita-fisica', 'approfondimento', array['movimento'], 'Attività fisica: quanto muoversi a ogni età', 'Le indicazioni di ISSalute sul movimento, con attenzione a chi ha più di 65 anni.',
   'Muoversi fa bene a pressione, cuore e polmoni, riduce il rischio di diabete di tipo 2 e di alcuni tumori e rinforza muscoli e ossa.

Dopo i 65 anni valgono le stesse indicazioni degli adulti: 150 minuti alla settimana di attività moderata, come camminare a passo svelto o andare in bicicletta in piano, oppure 75 minuti di attività intensa, ed esercizi di forza almeno due volte a settimana.

In più, per prevenire le cadute, servono esercizi di equilibrio: camminare all’indietro, di lato, in punta di piedi e sui talloni, alzarsi da seduti. Se non si riesce a fare tutto, l’obiettivo è muoversi almeno tre volte a settimana, secondo le proprie possibilità.',
   array['150 minuti di movimento moderato alla settimana.', 'Esercizi di forza due volte a settimana.', 'Dopo i 65 anni, anche esercizi di equilibrio.'],
   'ISSalute', 'https://www.issalute.it/index.php/la-salute-dalla-a-alla-z-menu/a/attivita-fisica', 'it', date '2026-12-01', 10),
  ('issalute-mai-troppo-tardi-per-muoversi', 'approfondimento', array['movimento'], '«Sono troppo vecchio per fare movimento?» No', 'ISSalute smonta un falso mito: muoversi porta benefici anche se si comincia in età avanzata.',
   'Molte persone anziane pensano che l’attività fisica sia roba da giovani, o che alla loro età possa essere pericolosa. ISSalute spiega che non è così: cominciare presto aiuta, ma i benefici arrivano anche se si inizia più tardi.

Il movimento costante rallenta l’invecchiamento, riduce i disturbi delle malattie già presenti, migliora le funzioni della mente, aumenta forza e massa muscolare e aiuta a non restare soli.

Sono importanti anche gli esercizi per l’equilibrio, che aiutano a prevenire le cadute.',
   array['Non è mai troppo tardi per cominciare.', 'Muoversi aiuta anche la mente e la vita sociale.', 'Anche l’equilibrio si allena.'],
   'ISSalute', 'https://www.issalute.it/index.php/falsi-miti-e-bufale/attivita-fisica/sono-troppo-vecchio-per-fare-movimento-alla-mia-eta', 'it', date '2026-12-01', 10),
  ('oms-attivita-fisica', 'approfondimento', array['movimento'], 'Movimento: ogni passo conta', 'Dall’OMS: qualsiasi quantità di attività fisica è meglio di niente, e stare meno tempo seduti fa bene a tutte le età.',
   'Il messaggio principale dell’OMS è semplice: qualsiasi quantità di movimento è meglio di niente, e ogni tipo di attività fisica conta.

Per gli adulti l’indicazione generale è di almeno 150 minuti alla settimana di attività moderata. A tutte le età conviene ridurre il tempo passato seduti, e gli esercizi che rinforzano i muscoli fanno bene a tutti.',
   array['Anche poco movimento è meglio di niente.', 'Riduci il tempo che passi seduto.', 'Rinforzare i muscoli fa bene a tutti.'],
   'OMS', 'https://www.who.int/news-room/fact-sheets/detail/physical-activity', 'en', date '2026-12-01', 20),
  ('zucchero-sempre-con-te', 'consiglio', array['diabete-tipo-1'], 'Tieni sempre con te uno zucchero veloce', 'Per un calo di glicemia (ipoglicemia) porta sempre con te uno zucchero che si assorbe in fretta. Dopo, mangia qualcosa che rilascia zuccheri più lentamente.', null, '{}'::text[], 'ISSalute', 'https://www.issalute.it/index.php/la-salute-dalla-a-alla-z-menu/d/diabete-di-tipo-1', 'it', date '2026-12-01', 10),
  ('vaccino-influenza-diabete', 'consiglio', array['diabete-tipo-1'], 'Chiedi del vaccino contro l’influenza', 'Con il diabete è indicato vaccinarsi contro l’influenza ogni autunno e contro la polmonite da pneumococco. Chiedi al tuo medico di famiglia.', null, '{}'::text[], 'ISSalute', 'https://www.issalute.it/index.php/la-salute-dalla-a-alla-z-menu/d/diabete-di-tipo-1', 'it', date '2026-12-01', 10),
  ('diabete-movimento', 'consiglio', array['diabete-tipo-1', 'diabete-tipo-2'], 'Muoviti almeno 150 minuti a settimana', 'Camminare a passo svelto o andare in bicicletta per almeno 150 minuti a settimana fa parte della cura di ogni giorno. Prima di iniziare un’attività nuova parlane con il medico: potrebbe servire adattare la cura o i pasti.', null, '{}'::text[], 'ISSalute', 'https://www.issalute.it/index.php/la-salute-dalla-a-alla-z-menu/d/diabete-di-tipo-1', 'it', date '2026-12-01', 10),
  ('controlla-i-piedi', 'consiglio', array['diabete-tipo-1', 'diabete-tipo-2'], 'Controlla i piedi ogni giorno', 'Con il diabete guarda i piedi ogni giorno: tagli, vesciche, arrossamenti o gonfiori. Lavali con acqua tiepida, tieni le unghie corte e usa scarpe della tua misura. Se una ferita non inizia a guarire in pochi giorni, chiama il medico.', null, '{}'::text[], 'ISSalute', 'https://www.issalute.it/index.php/la-salute-dalla-a-alla-z-menu/d/diabete-di-tipo-2', 'it', date '2026-12-01', 10),
  ('diabete-controlla-gli-occhi', 'consiglio', array['diabete-tipo-1', 'diabete-tipo-2', 'vista'], 'Con il diabete, fai controllare gli occhi', 'Serve una visita agli occhi, con l’esame del fondo dell’occhio, almeno ogni due anni. Vai prima se noti cambiamenti nella vista.', null, '{}'::text[], 'ISSalute', 'https://www.issalute.it/index.php/la-salute-dalla-a-alla-z-menu/d/diabete-di-tipo-2', 'it', date '2026-12-01', 10),
  ('cucina-senza-friggere', 'consiglio', array['diabete-tipo-2', 'alimentazione'], 'Cucina senza friggere', 'Preferisci la griglia, il forno o il vapore alla frittura, e l’olio vegetale al burro. Scegli carne magra o pesce e latticini magri, e porta in tavola cereali integrali, legumi, verdura e frutta.', null, '{}'::text[], 'ISSalute', 'https://www.issalute.it/index.php/la-salute-dalla-a-alla-z-menu/d/diabete-di-tipo-2', 'it', date '2026-12-01', 10),
  ('una-passeggiata-al-giorno', 'consiglio', array['diabete-tipo-2', 'movimento'], 'Comincia da una passeggiata al giorno', 'Se ti muovi poco, inizia con una passeggiata ogni giorno e riduci il tempo davanti a TV e computer. Poi aggiungi esercizi di forza due o più volte a settimana.', null, '{}'::text[], 'ISSalute', 'https://www.issalute.it/index.php/la-salute-dalla-a-alla-z-menu/d/diabete-di-tipo-2', 'it', date '2026-12-01', 10),
  ('controlli-diabete-tipo-2', 'consiglio', array['diabete-tipo-2'], 'Segna in agenda i controlli', 'Con il diabete di tipo 2 sono consigliati l’esame dell’emoglobina glicata almeno due volte l’anno e, una volta l’anno, elettrocardiogramma, controllo della pressione ed esame delle urine per i reni.', null, '{}'::text[], 'ISSalute', 'https://www.issalute.it/index.php/la-salute-dalla-a-alla-z-menu/d/diabete-di-tipo-2', 'it', date '2026-12-01', 10),
  ('misura-la-pressione', 'consiglio', array['ipertensione', 'cuore'], 'Misura la pressione, anche se stai bene', 'La pressione alta spesso non dà alcun disturbo: l’unico modo per saperlo è misurarla. Può farlo il medico, oppure puoi usare a casa un apparecchio automatico e far valutare i valori al medico.', null, '{}'::text[], 'OMS', 'https://www.who.int/news-room/fact-sheets/detail/hypertension', 'en', date '2026-12-01', 20),
  ('abitudini-per-la-pressione', 'consiglio', array['ipertensione'], 'Le abitudini che aiutano la pressione', 'Più frutta e verdura, meno tempo seduti, almeno 150 minuti di movimento moderato a settimana, niente fumo e poco alcol aiutano a tenere bassa la pressione. Se sei in sovrappeso, aiuta anche perdere qualche chilo.', null, '{}'::text[], 'OMS', 'https://www.who.int/news-room/fact-sheets/detail/hypertension', 'en', date '2026-12-01', 20),
  ('meno-sale', 'consiglio', array['ipertensione', 'cuore', 'alimentazione'], 'Meno di un cucchiaino di sale al giorno', 'L’OMS consiglia meno di 5 grammi di sale al giorno, circa un cucchiaino. Usa meno sale in cucina, evita le salse salate a tavola e scegli prodotti con meno sodio.', null, '{}'::text[], 'OMS', 'https://www.who.int/news-room/fact-sheets/detail/healthy-diet', 'en', date '2026-12-01', 20),
  ('segnali-infarto', 'consiglio', array['cuore'], 'Riconosci i segnali dell’infarto', 'Dolore o fastidio al centro del petto, che può arrivare a braccia, spalla sinistra, mascella o schiena, con fiato corto, nausea, sudore freddo o pallore. Se succede, chiama subito il 112.', null, '{}'::text[], 'OMS', 'https://www.who.int/news-room/fact-sheets/detail/cardiovascular-diseases-(cvds)', 'en', date '2026-12-01', 20),
  ('segnali-ictus', 'consiglio', array['cuore', 'ipertensione'], 'Riconosci i segnali dell’ictus', 'Debolezza improvvisa di viso, braccio o gamba, spesso da un solo lato; confusione; difficoltà a parlare, a capire, a vedere o a camminare; forte mal di testa senza motivo. Se succede, chiama subito il 112.', null, '{}'::text[], 'OMS', 'https://www.who.int/news-room/fact-sheets/detail/cardiovascular-diseases-(cvds)', 'en', date '2026-12-01', 20),
  ('smettere-di-fumare', 'consiglio', array['cuore', 'respiro', 'tumori'], 'Smettere di fumare conviene sempre', 'Smettere aiuta anche dopo molti anni di fumo: è il passo più importante per i polmoni e protegge anche il cuore. Il medico di famiglia può aiutarti.', null, '{}'::text[], 'OMS', 'https://www.who.int/news-room/fact-sheets/detail/chronic-obstructive-pulmonary-disease-(copd)', 'en', date '2026-12-01', 20),
  ('mente-attiva', 'consiglio', array['memoria'], 'Tieni la mente in allenamento', 'Coltiva i tuoi hobby, prova cose nuove e passa tempo con amici, familiari e persone del quartiere: fa bene alla mente.', null, '{}'::text[], 'OMS', 'https://www.who.int/news-room/fact-sheets/detail/dementia', 'en', date '2026-12-01', 20),
  ('scrivi-gli-impegni', 'consiglio', array['memoria'], 'Scrivi impegni e cose da fare', 'Un’agenda o un foglio con gli impegni del giorno aiuta nella vita di tutti i giorni. Porta con te un documento con il tuo indirizzo e i numeri da chiamare in caso di bisogno.', null, '{}'::text[], 'OMS', 'https://www.who.int/news-room/fact-sheets/detail/dementia', 'en', date '2026-12-01', 20),
  ('vista-udito-e-memoria', 'consiglio', array['memoria', 'udito', 'vista'], 'Vista e udito aiutano anche la memoria', 'Il calo della vista e dell’udito è tra i fattori di rischio della demenza su cui si può agire. Fai i controlli e, se servono, usa occhiali e apparecchio acustico.', null, '{}'::text[], 'OMS', 'https://www.who.int/news-room/fact-sheets/detail/dementia', 'en', date '2026-12-01', 20),
  ('chi-assiste', 'consiglio', array['memoria'], 'Se assisti un familiare, pensa anche a te', 'Chiedi aiuto a parenti, amici e professionisti, prenditi pause regolari e cura la tua salute. Esistono anche corsi e gruppi di sostegno per chi assiste.', null, '{}'::text[], 'OMS', 'https://www.who.int/news-room/fact-sheets/detail/dementia', 'en', date '2026-12-01', 20),
  ('allena-l-equilibrio', 'consiglio', array['ossa-cadute', 'movimento'], 'Allena l’equilibrio', 'Esercizi semplici come camminare all’indietro, di lato, in punta di piedi o sui talloni, e alzarsi da una sedia, aiutano a prevenire le cadute. Falli con calma, secondo le tue possibilità.', null, '{}'::text[], 'ISSalute', 'https://www.issalute.it/index.php/la-salute-dalla-a-alla-z-menu/a/attivita-fisica', 'it', date '2026-12-01', 10),
  ('casa-sicura', 'consiglio', array['ossa-cadute'], 'Rendi la casa più sicura', 'Buona luce in tutte le stanze, tappetini fissati o tolti, pavimenti asciutti, fili elettrici fuori dai passaggi, maniglie e superfici antiscivolo in bagno. Attenzione a scale, sedie e sgabelli traballanti.', null, '{}'::text[], 'ISSalute', 'https://www.issalute.it/index.php/la-salute-dalla-a-alla-z-menu/i/incidenti-domestici', 'it', date '2026-12-01', 10),
  ('telefono-a-portata-di-mano', 'consiglio', array['ossa-cadute'], 'Se vivi da solo, tieni il telefono vicino', 'Chi vive da solo deve poter chiamare aiuto facilmente in caso di caduta: tieni il telefono a portata di mano e i numeri importanti bene in vista.', null, '{}'::text[], 'ISSalute', 'https://www.issalute.it/index.php/la-salute-dalla-a-alla-z-menu/i/incidenti-domestici', 'it', date '2026-12-01', 10),
  ('scarpe-e-capogiri', 'consiglio', array['ossa-cadute'], 'Scarpe sicure e attenzione ai capogiri', 'Usa scarpe comode e sicure e fai controllare la vista. Se ti gira la testa quando ti alzi in piedi, parlane con il medico.', null, '{}'::text[], 'OMS', 'https://www.who.int/news-room/fact-sheets/detail/falls', 'en', date '2026-12-01', 20),
  ('visite-agli-occhi', 'consiglio', array['vista'], 'Fai controllare la vista regolarmente', 'Molti problemi agli occhi, se scoperti presto, si curano prima che facciano danni che non si recuperano. Anche gli occhiali giusti fanno una grande differenza.', null, '{}'::text[], 'OMS', 'https://www.who.int/news-room/fact-sheets/detail/blindness-and-visual-impairment', 'en', date '2026-12-01', 20),
  ('riabilitazione-visiva', 'consiglio', array['vista'], 'Se vedi poco, esiste la riabilitazione visiva', 'Quando la vista è ridotta in modo permanente, la riabilitazione visiva insegna a usare al meglio quello che si vede ancora, per continuare a fare le proprie attività.', null, '{}'::text[], 'OMS', 'https://www.who.int/news-room/fact-sheets/detail/blindness-and-visual-impairment', 'en', date '2026-12-01', 20),
  ('controllo-udito', 'consiglio', array['udito'], 'Fai un controllo dell’udito', 'Con l’età è utile controllare l’udito: scoprire presto un calo aiuta a trovare la soluzione giusta.', null, '{}'::text[], 'OMS', 'https://www.who.int/news-room/fact-sheets/detail/deafness-and-hearing-loss', 'en', date '2026-12-01', 20),
  ('abbassa-il-volume', 'consiglio', array['udito'], 'Abbassa il volume', 'Con cuffie e auricolari tieni il volume basso e fai delle pause. Fai pause anche nei luoghi molto rumorosi.', null, '{}'::text[], 'OMS', 'https://www.who.int/news-room/fact-sheets/detail/deafness-and-hearing-loss', 'en', date '2026-12-01', 20),
  ('aiuti-per-sentire', 'consiglio', array['udito'], 'Gli aiuti per sentire meglio', 'Apparecchi acustici, sottotitoli in TV e avvisi luminosi aiutano a restare in contatto con gli altri. Chiedi come usarli al meglio: anche l’uso si impara.', null, '{}'::text[], 'OMS', 'https://www.who.int/news-room/fact-sheets/detail/deafness-and-hearing-loss', 'en', date '2026-12-01', 20),
  ('riabilitazione-respiratoria', 'consiglio', array['respiro'], 'Impara a respirare meglio', 'La riabilitazione respiratoria insegna esercizi per respirare meglio e fare più cose con meno fatica. Chiedi al medico se fa per te.', null, '{}'::text[], 'OMS', 'https://www.who.int/news-room/fact-sheets/detail/chronic-obstructive-pulmonary-disease-(copd)', 'en', date '2026-12-01', 20),
  ('aria-pulita', 'consiglio', array['respiro'], 'Stai lontano dal fumo e dall’aria inquinata', 'Con la BPCO evita il fumo degli altri e limita il più possibile l’esposizione all’aria inquinata.', null, '{}'::text[], 'OMS', 'https://www.who.int/news-room/fact-sheets/detail/chronic-obstructive-pulmonary-disease-(copd)', 'en', date '2026-12-01', 20),
  ('vaccini-e-respiro', 'consiglio', array['respiro'], 'Chiedi dei vaccini', 'Con la BPCO l’OMS indica il vaccino contro l’influenza ogni anno, quello contro la polmonite e quelli contro il COVID-19. Parlane con il medico di famiglia.', null, '{}'::text[], 'OMS', 'https://www.who.int/news-room/fact-sheets/detail/chronic-obstructive-pulmonary-disease-(copd)', 'en', date '2026-12-01', 20),
  ('screening-tumori', 'consiglio', array['tumori'], 'Gli screening scoprono i tumori prima', 'Esami come la mammografia o il test HPV cercano segni di tumore prima che diano disturbi. Chiedi al medico quali sono indicati per te.', null, '{}'::text[], 'OMS', 'https://www.who.int/news-room/fact-sheets/detail/cancer', 'en', date '2026-12-01', 20),
  ('segnali-da-non-ignorare', 'consiglio', array['tumori'], 'Un segnale strano che non passa? Parlane presto', 'Un tumore scoperto presto risponde meglio alle cure. Se noti un cambiamento nel corpo che non passa, non aspettare: parlane con il medico.', null, '{}'::text[], 'OMS', 'https://www.who.int/news-room/fact-sheets/detail/cancer', 'en', date '2026-12-01', 20),
  ('proteggi-la-pelle', 'consiglio', array['tumori'], 'Proteggi la pelle dal sole', 'Proteggi la pelle quando sei al sole ed evita le lampade abbronzanti: i raggi ultravioletti aumentano il rischio di tumori della pelle.', null, '{}'::text[], 'OMS', 'https://www.who.int/news-room/fact-sheets/detail/cancer', 'en', date '2026-12-01', 20),
  ('fai-cose-che-ti-piacciono', 'consiglio', array['umore'], 'Continua a fare quello che ti piace', 'Quando l’umore è giù aiuta continuare le attività che ti piacevano, anche poco alla volta, e muoversi un po’ ogni giorno: basta una breve passeggiata.', null, '{}'::text[], 'OMS', 'https://www.who.int/news-room/fact-sheets/detail/depression', 'en', date '2026-12-01', 20),
  ('parlane-con-qualcuno', 'consiglio', array['umore'], 'Parlane con qualcuno', 'Racconta come ti senti a una persona di cui ti fidi e chiedi aiuto al tuo medico. Se pensi di farti del male, chiama subito il 112.', null, '{}'::text[], 'OMS', 'https://www.who.int/news-room/fact-sheets/detail/depression', 'en', date '2026-12-01', 20),
  ('orari-regolari', 'consiglio', array['umore'], 'Orari regolari per pasti e sonno', 'Mangiare e dormire a orari regolari aiuta l’umore. Evita o riduci l’alcol.', null, '{}'::text[], 'OMS', 'https://www.who.int/news-room/fact-sheets/detail/depression', 'en', date '2026-12-01', 20),
  ('resta-in-contatto', 'consiglio', array['umore', 'memoria'], 'Resta in contatto con le persone care', 'Telefonare, vedersi, partecipare alla vita del quartiere: stare con gli altri fa bene all’umore.', null, '{}'::text[], 'OMS', 'https://www.who.int/news-room/fact-sheets/detail/depression', 'en', date '2026-12-01', 20),
  ('frutta-e-verdura', 'consiglio', array['alimentazione'], 'Frutta e verdura ogni giorno', 'L’OMS consiglia almeno 400 grammi di frutta e verdura al giorno, da distribuire nei pasti.', null, '{}'::text[], 'OMS', 'https://www.who.int/news-room/fact-sheets/detail/healthy-diet', 'en', date '2026-12-01', 20),
  ('zuccheri-nascosti', 'consiglio', array['alimentazione'], 'Attenzione agli zuccheri nascosti', 'Anche i succhi di frutta contengono zuccheri, pure quelli senza zucchero aggiunto. L’OMS consiglia di restare sotto i 50 grammi di zuccheri liberi al giorno, meglio sotto i 25.', null, '{}'::text[], 'OMS', 'https://www.who.int/news-room/fact-sheets/detail/healthy-diet', 'en', date '2026-12-01', 20),
  ('150-minuti', 'consiglio', array['movimento'], '150 minuti di movimento a settimana', 'Per gli adulti, anche dopo i 65 anni: 150 minuti a settimana di attività moderata, come camminare a passo svelto, più esercizi di forza due volte a settimana.', null, '{}'::text[], 'ISSalute', 'https://www.issalute.it/index.php/la-salute-dalla-a-alla-z-menu/a/attivita-fisica', 'it', date '2026-12-01', 10),
  ('ogni-passo-conta', 'consiglio', array['movimento'], 'Ogni passo conta', 'Qualsiasi movimento è meglio di niente: fai le scale, cammina per le commissioni e alzati spesso se stai seduto a lungo.', null, '{}'::text[], 'OMS', 'https://www.who.int/news-room/fact-sheets/detail/physical-activity', 'en', date '2026-12-01', 20);
