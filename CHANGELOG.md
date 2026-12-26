# Changelog

All notable changes to this project are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- **Continue with Google** (accounts mode) on the log in and sign-up pages, when `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set, and a public `/privacy` page. Adds the nullable column `accounts.google_id` (migration 0008). See `docs/development/accounts.md`.
- **Admin area** (accounts mode) at `/admin`: activity of the last 7 days, accounts with search, new passwords, sign-out and admin access, content per level with the most missed items, and the backup tools that were in Settings. No schema change. See `docs/development/accounts.md`.
- **Guest mode** (accounts mode): "Continue as guest" on the log in and sign-up pages starts learning without an account. Signing up later keeps the progress; ending guest mode deletes it. No schema change. See `docs/development/accounts.md`.
- **Practice as its own domain (skill gym).** New language-agnostic engine `src/core/practice`: skills with ordered stages, configurable requirements, and a rule that moves the learner up when they do well, back a stage when they struggle, and always says why. Japanese defines five skills (Writing, Reading, Listening, Vocabulary, Grammar) in `data/japanese/practice/framework.json`, ordered by complexity and independent of JLPT level. The Practice page shows each skill's stage ladder; the dashboard shows the stage reached per skill, separate from course progress. Planned stages are listed and never offered.
- **Writing words, phrases and sentences by hand** (Practice → Writing, stages 2-4): a wide writing area, the meaning and sound as the cue, then the model is shown and the learner rates their own writing (correct, almost, not yet). The app does not read handwriting and says so. New skills `ja.word.writing`, `ja.sentence.writing` and `ja.listening.word` (word listening).
- **Admin, backup and moving servers.** Accounts have a role; the first admin is created from `ADMIN_EMAIL` + `ADMIN_PASSWORD` on start. `APP_SECRET` keys session-token HMACs; `APP_URL` with https marks cookies Secure. Admins can download all data (except sign-in sessions) as a `.tar.gz` and restore it, confirmed by typing IMPOR, in one transaction; tested between SQLite, MySQL and PostgreSQL. Guide in `docs/MIGRATION.md`. Migration `0007_account_role` for all three databases.
- **N4 grammar completed.** Six lessons (40-45) with 19 more N4 patterns (〜と思う, 〜けど, 〜とか, 〜って, 〜ないと, 〜ちゃだめ, 〜ように言う, お〜ください, 〜てすみません, 〜ようとする, 〜てばかり, 〜ば〜ほど, 〜おかげで, 〜せいで, 〜たら (discovery), 〜がする, 〜に見える, 〜によって, 〜途中で). N4 now has 120 grammar points and 240 sentences in 45 lessons.
- **Furigana in sentences.** Lesson sentences, grammar examples, sentence-building pieces and feedback show learned kanji with furigana. 169 sentences converted by `scripts/content/add-furigana.py`, only with kanji taught up to that lesson; speech uses the reading.
- **N4 coverage.** 29 new N4 lessons (11-39) with the rest of the N4 word list, 71 more grammar points and 142 sentences. N4 now has 732 words and 101 grammar points. All new Indonesian meanings were run through the Indonesian check.
- **Indonesian meaning check.** `scripts/content/check-indonesian.py` compares every Indonesian word and kanji meaning with the Open Multilingual Wordnet (Wordnet Bahasa, MIT) and writes the ones to review to `docs/review/indonesian-meanings.md`. Four meanings were corrected.
- **N5 coverage.** 28 new N5 lessons (7-34) with the rest of the N5 word list, 56 more grammar points and 112 sentences, and the 79 N5 kanji taught inside lessons. N5 now has 668 words and 75 grammar points. Existing N5 words gained their kanji spelling. New `homonym` field keeps words with the same kana apart.
- **N4 Core course.** Ten original lessons with 140 words, 30 grammar points, 60 sentences and the 166 N4 kanji spread across them, kanji meaning/reading activities, an N4 mock assessment with a kanji section, and audio. N4 can now be chosen as a level, which also opens the N4 Practice content. New kanji are introduced with their meaning and readings before the first question.
- **Kanji with stroke order.** 245 kanji (79 N5, 166 N4) from KANJIDIC2, KanjiVG and Waller's JLPT lists, with EN/ID meanings. New Practice skill Kanji (meaning, reading, writing with animated stroke order) and a kanji reference page at `/learn/kanji`.
- **Practice follows the learner's level.** Content items carry a level; Practice offers only content up to the learner's current level (foundation learners practise up to N5). Stages above it show "Opens at N4" and are not offered. Aozora excerpts are levelled N4/N3/N2 (editorial estimate).
- **Furigana and authentic texts.** Reading stages Paragraph and Real-world are open: 9 excerpts from ごん狐, 手袋を買いに and 蜘蛛の糸 (public domain, Aozora Bunko) shown with furigana (`漢字《よみ》` notation, `src/languages/japanese/ruby.ts`), with a meaning in EN/ID after the answer and a source credit. `scripts/content/import-aozora.py` copies the Japanese from the source text.
- **Native sentences (Tatoeba).** 137 authentic short sentences with English and Indonesian translations, imported by `scripts/content/import-tatoeba.py` (CC BY 2.0 FR). New Reading and Listening stage `native`, 137 audio clips, per-sentence credit after answering and in Settings → Credits.
- **Practice stages for context and free writing, short texts and conversations.** 16 original writing situations (10 context, 6 free production), 6 short texts and 6 conversations with a comprehension question each (ID/EN), 27 new audio clips, and skills `ja.situation.writing`, `ja.reading.passage`, `ja.listening.dialogue`. Writing is self-rated against a model; reading and listening are graded by the answer. Paragraphs and real-world material stay planned. Practice now draws its content from the whole content store instead of the lessons.
- Migration `0006_practice_stage` adds the nullable `learning_attempts.practice_stage` column (SQLite, MySQL/MariaDB, PostgreSQL). Existing rows are unchanged. See `docs/product/practice.md` and `docs/architecture/practice-domain.md`.
- **Optional accounts** (`AUTH_MODE=accounts`): email and password sign-up, log in and log out, one learner per account, scrypt password hashes, hashed session tokens, sign-in rate limiting. Default `single` mode is unchanged. The first account keeps existing progress. New tables `accounts` and `account_sessions` (migration `0005_accounts` for SQLite, MySQL/MariaDB and PostgreSQL). See `docs/development/accounts.md`.
- **Exam conditions for the mock assessment.** No per-question feedback, a countdown per section (configurable in the level spec), unanswered questions count as wrong, and a link to the result. Practice sessions are unchanged.
- **N5 lessons 2-6** (numbers and shopping, time and daily life, places and directions, food and ordering, family and people): 63 words, 15 grammar points and 31 sentences, all original, ID/EN. New **sentence reading** and **sentence listening** activities and skills (`ja.reading.sentence`, `ja.listening.sentence`) with meaning options; the proficiency page now measures N5 reading and listening on sentences, and the mock assessment has reading and listening sections. Writing production remains planned, so Certification Ready stays out of reach.
- **Complete kana.** Voiced (dakuten), semi-voiced (handakuten) and combination kana for hiragana and katakana (104 each), 11 new lessons per script, confusable pairs (は/ば/ぱ, し/じ, ず/づ, …), and ぢ/づ accepted as ji/zu. Kana items may now be two characters. Sounds that read the same (じ/ぢ, ず/づ) are never offered as options for each other in sound questions.
- **Introduction before assessment.** Before the first question about characters the learner has not practiced, a teaching screen shows each character with its reading and a Play button ("あ is read as “a”"). Nothing is scored or recorded as an attempt. It is resolved from content data and needs no schema change.
- **Writing feedback separates correctness from precision.** After comparing with the model the learner confirms whether it is the character; the measured stroke count and shape similarity rate it excellent, good or needs improvement. A correct but imprecise character offers **Improve writing** or **Continue anyway** and is never recorded as a failure; a wrong one offers **Try again** and is recorded. Quality and shape score are kept in the existing `writing_samples.analysis` JSON.
- **Change learning language** control (generic `LearningLanguageSwitcher`) in the sidebar and phone header of every learning page. It opens language selection and never touches progress; the interface-language menu stays separate.

- **Proficiency framework (N5 reference implementation).** A language-agnostic engine (`src/core/proficiency`) turns existing mastery and attempts into competency progress, a prerequisite check (Foundation → N5 from kana evidence), a mock assessment result and a readiness recommendation (Not Ready, Developing, Assessment Ready, Certification Ready). New `/proficiency` page with an N5 entry explanation, evidence per competency, exam-aligned vs platform-only skills, and honest "coming later" skills. Thresholds are labelled _Platform Internal Standard_; the mock result is _Platform Mock Assessment Result_, never an official JLPT score. No schema change: proficiency is derived, assessment attempts use the existing `mode = "assessment"`. See `docs/product/proficiency-framework.md`.
- **Mock assessment sessions** (`/practice/session?kind=assessment`): items the learner has practiced least, reported with how many were new to them.

### Changed

- Writing no longer asks for a three-way self-grade: it asks whether the character matches the model (Not yet / Yes, it matches).
- Foundation sound recognition is now sound → character: a large labelled **Play sound** button (replayable, never autoplayed) and character options, instead of showing the character and asking for its romaji. Without a Japanese voice on the device it falls back to character → sound and says so.
- Every kana activity instruction states what the learner receives, what to do and what answer is expected (ID/EN). Recall no longer plays the sound before answering; writing is prompted by the sound with a labelled audio button.
- Feedback shows the character with its sound ("あ = a"), one short hint, and "Listen again". The recognition activity's success criteria are now `audio_recognition` and `recognition`; re-run `npm run db:seed` to update existing databases (no schema change).
- Answer options: commonly confused characters first, then the other items of the same lesson. Characters that sound the same (お/を, オ/ヲ) are never offered for each other.
- Practice pages show where the learner is ("Japanese · Foundation · Lesson 1 · Hiragana: Vowels"). Lesson characters can be tapped to hear them. A new learner who chooses a level opens its first lesson instead of the dashboard.
- The interface-language switch is now a menu (`🌐 Bahasa Indonesia ▾`, `🌐 ID ▾` on phones) with radio options; it closes on Escape or outside click.
- The learning-context chip shows language · level · lesson and opens the learning path; the learning language is changed from there.
- `/learn` is now the learning path: where you are, every level with its status, and the lessons of a selected level (`?level=`), with switching between levels that have curriculum.
- Lesson pages show a breadcrumb, the situation and lesson objective, "What you'll learn", and Learn → Practice → Apply → Check.
- Skill mastery and readiness are measured per skill on the items that skill's activities train; the dashboard and progress page show only skills in the current level. The progress page groups items by course.
- Practice supports any content type: words show their meaning as choices, and recall accepts kana, kanji or romaji.
- Database migration `0004`: `content_items.level_id`, `content_item_translations`, `lesson_translations.objective`. Existing databases upgrade automatically.

- The app opens with language selection ("What do you want to learn?") instead of the Japanese dashboard; the dashboard moved to `/dashboard`. Learners with existing progress go straight to their dashboard.
- Japanese Foundation is split into two courses, Hiragana and Katakana (lesson and activity ids unchanged, so progress is kept). Course files now live in `data/japanese/curriculum/courses/`, listed by `levels.json`.
- Design tokens follow the platform palette (background #F8F9FA, primary #1F2937, accent #6366F1, …). The logo mark is now language-neutral ("A文").
- Database migration `0003`: language catalog fields, `levels.framework_level`, `learner_languages`. Existing databases upgrade automatically.

- Database migrations `0001` and `0002` move curriculum titles into translation tables. Existing databases upgrade automatically on startup.
- Practice routes are now `/activities/<id>` and `/practice/session`, replacing `/practice/reading` and `/practice/writing`.

### Added

- Japanese N5, lesson 1 (Introductions), all original content: 12 words, 4 grammar points with explanations, examples and common mistakes, and 6 sentences; activities for word recognition, word recall and sentence building.
- Japanese content models for vocabulary, grammar, sentences and kanji (kanji not populated), linked to JLPT levels; romaji as a temporary scaffold.
- Sentence-building exercise (arrange the pieces).
- Lesson objectives for every lesson, and content validation for lesson objectives, sentence pieces and template content types.
- Language catalog (`data/languages.json`): Japanese available; English, Mandarin Chinese, Spanish, German, French and Korean coming soon, with their proficiency frameworks (CEFR, HSK, TOPIK). Coming-soon languages cannot be started.
- Level selection ("Where are you starting?") for a language's framework: Japanese JLPT with Foundation and N5–N1; levels without curriculum are shown as in development.
- Learning language, proficiency level and UI language as separate, persisted choices; per-language current level.
- Global ID / EN switch and learning-language chip in the app shell; `/languages` switcher.
- `LanguageCard` and `ProficiencyCard` components.
- PostgreSQL idle-connection errors are logged instead of crashing the server.
- Activity system: activities with type, skill, difficulty, evaluation strategy, reusable success criteria, pass score and target mastery; measurable, localized objectives, instructions and explanations; a learning outcome at the end of every session.
- Learning loop per lesson, generated from data templates: recognize (multiple choice) → recall (typed) → write (handwriting). New `ja.kana.recognition` skill.
- Localization: Bahasa Indonesia and English interface (`locales/`), locale chosen from the learner's setting, the browser, or `DEFAULT_LOCALE`; a Settings page; content translations in `*_translations` tables; module-owned messages.
- Curriculum levels (Foundation) above courses.
- Three separate progress measures on the dashboard: course progress, skill mastery and learning readiness.
- Confusion pairs: detected from answers, recommended for targeted practice, resolved after correct answers; curated commonly confused kana used as distractors.
- Explainable recommendations with reason codes.
- Design-system components: `ProgressRing`, `LearningProgress`, `MasteryCard`, `ActivityCard`, `PracticePrompt`, `ReviewCard`, `HandwritingCanvas`.
- Project foundation: Next.js App Router, TypeScript, Tailwind CSS, Drizzle ORM, Vitest and Playwright.
- Database support for MySQL/MariaDB, PostgreSQL and SQLite (libSQL), detected automatically from `DATABASE_URL`, hosting-panel `DB_*` variables (cPanel, Plesk, aaPanel) or platform variables (`MYSQL_URL`, `POSTGRES_URL`, `PG*`, …).
- Automatic migrations and content seeding on server start (`AUTO_MIGRATE`, `AUTO_SEED`), serialised with a database lock across processes.
- `server.js` startup file for cPanel/Plesk "Setup Node.js App" and similar panels; `npm run db:check` to verify the detected connection.
- Language-agnostic core learning engine: the `LanguageModule` contract, capabilities and skills, a mastery engine with six states, a Leitner review scheduler, an assessment model, rule-based recommendations and analytics helpers.
- Japanese language module with hiragana and katakana (46 + 46) content, romaji grading and a kana curriculum of 18 lessons.
- Handwriting foundation: Pointer Events stroke capture (pen, touch, mouse; pressure optional), stroke feature extraction, a pluggable analyzer interface with a stroke-count analyzer, writing scoring and progressive guidance stages.
- UI: dashboard, curriculum, lessons, reading-recall practice, writing practice, review queue and progress pages; responsive and tablet-first, with light and dark themes.
- Open-source documentation: README, contributing guide, code of conduct, security policy, and product, architecture and development docs.
