import { isEnglish } from './index'
import type { ToolsInfo, ToolCate } from '@/components/Tools/tools.type'

/**
 * Normalize tool URL path: strip trailing slash and lowercase
 */
export function normalizeToolUrl(url: string): string {
  if (!url) return ''
  return url.replace(/\/+$/, '').toLowerCase()
}

/**
 * Category English names keyed by category ID
 */
export const categoryEnById: Record<number, string> = {
  2: 'Dev & Ops',
  3: 'Text Tools',
  4: 'Education & Study',
  5: 'Image Tools',
  7: 'Utilities',
  8: 'Data & Charts',
  9: 'Random & Choice',
  10: 'AI Tools',
  11: 'Fun & Games',
  12: 'Curated Sites',
  13: 'Content & Notes',
  14: 'Encoding & Crypto',
  15: 'Audio & Video',
}

/**
 * Category English names keyed by Chinese title (fallback when id is unavailable)
 */
export const categoryEnByName: Record<string, string> = {
  开发运维: 'Dev & Ops',
  编码与加密: 'Encoding & Crypto',
  文本处理: 'Text Tools',
  教育学术: 'Education & Study',
  图片处理: 'Image Tools',
  数据图表: 'Data & Charts',
  趣味互动: 'Fun & Games',
  选择随机: 'Random & Choice',
  其他工具: 'Utilities',
  AI工具: 'AI Tools',
  好物网站: 'Curated Sites',
  内容管理: 'Content & Notes',
  音视频工具: 'Audio & Video',
  其他: 'Other',
}

export interface ToolTranslation {
  title: string
  desc?: string
}

/**
 * Tool English titles & descriptions keyed by normalized URL (without trailing slash)
 */
export const toolEnMap: Record<string, ToolTranslation> = {
  // External / Curated links
  'https://adoptium.net': {
    title: 'Upload.app',
    desc: 'Overseas APK/XAPK file hosting and sharing platform with virus scanning and community-shared packages',
  },
  'https://mjj.today': {
    title: 'PICUI Image Host',
    desc: 'Free image hosting up to 10MB per image, drag-and-drop batch upload with URL, HTML, BBCode, and Markdown links',
  },
  'https://linux.do': {
    title: 'GreenVideo',
    desc: 'All-in-one video, audio, and image downloader supporting Instagram, Bilibili, Douyin, Facebook, Weverse, and more',
  },
  'https://github.com/evolinkai/awesome-gpt-image-2-prompts/blob/main/readme_zh-cn.md': {
    title: 'FMHY',
    desc: 'The largest collection of free resources on the internet covering streaming, downloads, games, reading, AI tools, and apps',
  },

  // Dev & Ops
  '/randompassword': {
    title: 'Random Password Generator',
    desc: 'Generate strong random passwords and strings in batch',
  },
  '/uuid': {
    title: 'UUID Generator',
    desc: 'Generate UUIDs in batch online',
  },
  '/timetran': {
    title: 'Timestamp Converter',
    desc: 'Convert Unix timestamps and view the current timestamp online',
  },
  '/md5': {
    title: 'MD5 Hash Generator',
    desc: 'Compute 32-bit and 16-bit MD5 hashes online',
  },
  '/json': {
    title: 'JSON Formatter & Viewer',
    desc: 'Edit and preview JSON in real time with syntax highlighting, validation, formatting, escaping, and minification',
  },
  '/csv-json': {
    title: 'CSV/TSV ↔ JSON Converter',
    desc: 'Convert between CSV, TSV, and JSON with header inference and delimiter options',
  },
  '/json-yaml': {
    title: 'JSON/YAML Formatter & Diff',
    desc: 'Format, compare, and convert between JSON and YAML',
  },
  '/reg': {
    title: 'Regex Tester',
    desc: 'Test regular expressions online with a library of common patterns',
  },
  '/reg-viz': {
    title: 'Regex Visualizer',
    desc: 'Visualize regex matching step by step with color-coded match highlights',
  },
  '/httpstatuscode': {
    title: 'HTTP Status Codes',
    desc: 'Reference guide to HTTP status code names and meanings',
  },
  '/jwt': {
    title: 'JWT Decoder',
    desc: 'Parse and decode JSON Web Tokens (JWT) online',
  },
  '/filesize': {
    title: 'File Size Converter',
    desc: 'Convert file sizes between bytes, KB, MB, GB, TB, and more',
  },
  '/cron': {
    title: 'Cron Expression Generator',
    desc: 'Generate and parse Cron expressions online for scheduled tasks',
  },
  '/crontab': {
    title: 'Cron Expression Generator',
    desc: 'Parse, build, and preview Cron schedules',
  },
  '/htmlentity': {
    title: 'HTML Entity Encoder/Decoder',
    desc: 'Escape HTML characters to entities and unescape entities back to HTML',
  },
  '/postman': {
    title: 'Online HTTP Client',
    desc: 'Lightweight Postman alternative to build HTTP requests and inspect JSON, form, and raw responses',
  },
  '/jsforamt': {
    title: 'JS Formatter & Minifier',
    desc: 'Format, minify, obfuscate, and deobfuscate JavaScript code online',
  },
  '/jsformat': {
    title: 'JavaScript Formatter',
    desc: 'Format, beautify, and minify JavaScript code',
  },
  '/htmlformat': {
    title: 'HTML/XML Formatter',
    desc: 'Format and beautify HTML and XML code online',
  },
  '/cssformat': {
    title: 'CSS Formatter & Minifier',
    desc: 'Format, beautify, and minify CSS stylesheets online',
  },
  '/urlparams': {
    title: 'URL Query Parser & Builder',
    desc: 'Parse query strings like ?a=1&b=2, edit parameters, and rebuild URLs',
  },
  '/naming-case': {
    title: 'Naming Case Converter',
    desc: 'Convert between snake_case, camelCase, PascalCase, and kebab-case line by line',
  },
  '/hash': {
    title: 'Hash & HMAC Calculator',
    desc: 'Compute SHA-1, SHA-256, SHA-512, and HMAC-SHA256 digests for text or files',
  },
  '/cookie': {
    title: 'Cookie Parser & Builder',
    desc: 'Parse and build Cookie headers with Domain, Path, Expires, and other attributes',
  },
  '/mysql-to-go': {
    title: 'MySQL to Go Struct',
    desc: 'Convert MySQL table schemas to Go structs with type mapping, tags, and naming conventions',
  },
  '/json-to-types': {
    title: 'JSON to Code Types',
    desc: 'Infer types from JSON and generate TypeScript, Go Struct, Java Class, Python Dataclass, and Zod schemas',
  },
  '/curl-to-code': {
    title: 'cURL to Code Converter',
    desc: 'Convert cURL commands to JS Fetch, Axios, Python Requests, Go net/http, and PHP cURL',
  },
  '/css-shadow': {
    title: 'CSS Shadow & Glassmorphism',
    desc: 'Visually design CSS box-shadow and glassmorphism effects with presets and one-click CSS copy',
  },
  '/nginx-generator': {
    title: 'Nginx Config Generator',
    desc: 'Visually generate production Nginx configs with reverse proxy, SPA, HTTPS, HTTP/2, Gzip, WebSocket, and CORS',
  },
  '/docker-compose-gen': {
    title: 'Docker Compose Generator',
    desc: 'Select Nginx, MySQL, PostgreSQL, Redis, or MongoDB services and generate a docker-compose.yml file',
  },
  '/jsonpath': {
    title: 'JSONPath Online Query',
    desc: 'Query nested JSON in real time with JSONPath wildcards, slices, recursion, filters, and deduplicated export',
  },
  '/mongo-to-sqlite': {
    title: 'MongoDB JSON to SQLite SQL',
    desc: 'Convert MongoDB JSON arrays or NDJSON exports into SQLite SQL with automatic schema inference',
  },
  '/short-link': {
    title: 'Short Link Generator',
    desc: 'Shorten long URLs with optional custom slugs for easy sharing',
  },
  '/mock-data': {
    title: 'Mock Data Generator',
    desc: 'Define schemas visually and generate fake test data with 16 field types and cloud sync',
  },
  '/oss-manager': {
    title: 'Alibaba Cloud OSS Manager',
    desc: 'Manage Alibaba Cloud OSS buckets online via encrypted STS credentials with file editing and HTML preview',
  },
  '/code-image': {
    title: 'Code to Image Generator',
    desc: 'Create syntax-highlighted code screenshots with 190+ languages, 8 themes, custom fonts, and watermarks',
  },
  '/xml-format': {
    title: 'XML Formatter',
    desc: 'Format and minify XML online with indentation options, preserving comments, CDATA, and DOCTYPE',
  },
  '/sql-format': {
    title: 'SQL Formatter',
    desc: 'Beautify or minify SQL across 15 dialects including MySQL and PostgreSQL with keyword casing options',
  },
  '/sqlformat': {
    title: 'SQL Formatter',
    desc: 'Beautify and format SQL queries for multiple dialects',
  },
  '/css-gradient': {
    title: 'CSS Gradient Generator',
    desc: 'Visually create linear, radial, and conic CSS gradients with multi-stop editing and live preview',
  },
  '/html-colors': {
    title: 'HTML Color Chart',
    desc: 'W3C 140 standard HTML/CSS named colors, interactive 2D color picker, harmonies, shades/tints, Flat & Material charts with one-click HEX/RGB/HSL copy',
  },
  '/chmod': {
    title: 'Chmod Permission Calculator',
    desc: 'Calculate Linux file permissions in octal and symbolic notation with special bits and common presets',
  },
  '/radix': {
    title: 'Radix Base Converter',
    desc: 'Convert numbers between bases 2 to 36 including decimals, negatives, and arbitrary-precision big integers',
  },
  '/subnet': {
    title: 'Subnet & IP Calculator',
    desc: 'Calculate network address, broadcast, usable host range, wildcard mask, and CIDR reference table',
  },

  // Encoding & Crypto
  '/urlencode': {
    title: 'URL Encoder & Decoder',
    desc: 'Encode and decode URL strings (UrlEncode and UrlDecode) online',
  },
  '/unicode': {
    title: 'Unicode Converter',
    desc: 'Convert between Chinese/text and Unicode (\\uXXXX, &#xXXXX;, %uXXXX) with optional ASCII preservation',
  },
  '/base64': {
    title: 'Base64 Encoder & Decoder',
    desc: 'Encode and decode text with Base64 in real time, supporting UTF-8 and Chinese',
  },
  '/charset': {
    title: 'Character Encoding Converter',
    desc: 'Convert between characters and byte sequences in UTF, GBK, GB18030, Big5, hex, and decimal',
  },
  '/text-crypto': {
    title: 'Text Encryption & Decryption',
    desc: 'Encrypt and decrypt sensitive text using AES-GCM with password-derived keys and Base64 output',
  },
  '/zero-width-watermark': {
    title: 'Zero-Width Watermark',
    desc: 'Embed invisible Unicode zero-width watermarks into text, decode hidden traces, or strip zero-width characters',
  },

  // Text Tools
  '/diff': {
    title: 'Text Diff Checker',
    desc: 'Compare two texts or code snippets side by side with difference highlighting',
  },
  '/markdown': {
    title: 'Markdown Editor',
    desc: 'Create and edit Markdown online with live preview and file export',
  },
  '/wordcount': {
    title: 'Word Counter',
    desc: 'Count characters, words, paragraphs, and punctuation online',
  },
  '/textremoveduplicate': {
    title: 'Remove Duplicate Lines',
    desc: 'Remove duplicate lines from text or lists in one click',
  },
  '/stringclean': {
    title: 'Whitespace & Line Cleaner',
    desc: 'Strip all spaces, trim leading/trailing spaces, collapse extra spaces, or remove blank lines',
  },
  '/asciiwordpic': {
    title: 'ASCII Text Art Generator',
    desc: 'Generate ASCII banner art from text online',
  },
  '/textedit': {
    title: 'Rich Text & HTML Editor',
    desc: 'Online rich text editor with live HTML preview and HTML source extraction',
  },
  '/pdf-editor': {
    title: 'PDF Header & Footer Editor',
    desc: 'Add custom headers and footers to PDFs with configurable text, font, size, and alignment',
  },
  '/text-to-pdf': {
    title: 'Text to PDF Converter',
    desc: 'Convert text to A4 PDF locally with Chinese support, word wrap, pagination, and page splitting',
  },
  '/table-convert': {
    title: 'Excel/CSV Table Converter',
    desc: 'Convert Excel, CSV, or pasted tables to Markdown, SQL INSERT, JSON arrays, HTML tables, or CSV',
  },
  '/text-extractor': {
    title: 'Bulk Text Extractor',
    desc: 'Extract URLs, emails, phone numbers, IPv4, dates, numbers, or custom regex matches with dedup and export',
  },
  '/wechat-format': {
    title: 'WeChat Article Formatter',
    desc: 'Format Markdown into WeChat Official Account articles with themes, code highlighting, and table of contents',
  },
  '/word-frequency': {
    title: 'Word Frequency Analyzer',
    desc: 'Analyze Chinese and English word frequencies with visual charts and CSV export',
  },
  '/chinese-convert': {
    title: 'Simplified / Traditional Chinese',
    desc: 'Convert between Simplified, Taiwan Traditional, and Hong Kong Traditional Chinese using OpenCC',
  },
  '/pinyin': {
    title: 'Chinese to Pinyin',
    desc: 'Convert Chinese characters to Pinyin with tone marks, numbers, initials, and polyphone support',
  },
  '/text-sort': {
    title: 'Text Line Sorter',
    desc: 'Sort lines by Pinyin, number, or length with deduplication, reverse, and shuffle options',
  },
  '/lorem': {
    title: 'Lorem Ipsum Generator',
    desc: 'Generate Chinese or Latin Lorem Ipsum placeholder text with custom paragraph and sentence counts',
  },

  // Education & Study
  '/unit': {
    title: 'Unit Converter',
    desc: 'Convert weight, length, area, time, angle, speed, temperature, pressure, energy, and power units',
  },
  '/physics': {
    title: 'Physics Formulas Reference',
    desc: 'Quick reference for mechanics, thermodynamics, electromagnetism, optics, and atomic physics formulas',
  },
  '/math': {
    title: 'Math Formulas Reference',
    desc: 'Quick reference for algebra, trigonometry, geometry, calculus, linear algebra, and probability formulas',
  },
  '/morse': {
    title: 'Morse Code Translator',
    desc: 'Encode and decode Morse code with Chinese character support',
  },
  '/scaletran': {
    title: 'Base Converter (2–64)',
    desc: 'Convert numbers between any bases from 2 to 64 online',
  },
  '/ascii': {
    title: 'ASCII Table',
    desc: 'Complete ASCII reference table for control codes, standard characters, and extended characters',
  },
  '/unit/?active=length': {
    title: 'Length Unit Converter',
    desc: 'Convert metric, imperial, and traditional Chinese length units',
  },
  '/unit/?active=area': {
    title: 'Area Unit Converter',
    desc: 'Convert metric, imperial, and traditional Chinese area units',
  },
  '/unit/?active=weight': {
    title: 'Weight Unit Converter',
    desc: 'Convert metric, imperial (avoirdupois & troy), and traditional Chinese weight units',
  },
  '/unit/?active=time': {
    title: 'Time Unit Converter',
    desc: 'Convert standard international time units',
  },
  '/unit/?active=temperature': {
    title: 'Temperature Unit Converter',
    desc: 'Convert Celsius, Fahrenheit, Kelvin, and other temperature scales',
  },
  '/unit/?active=pressure': {
    title: 'Pressure Unit Converter',
    desc: 'Convert Pa, kPa, hPa, MPa, bar, torr, psi, and more',
  },
  '/unit/?active=heat': {
    title: 'Energy & Heat Converter',
    desc: 'Convert Wh, mWh, kWh, MWh, J, kJ, and other energy units',
  },
  '/unit/?active=power': {
    title: 'Power Unit Converter',
    desc: 'Convert W, mW, kW, MW, GW, and other power units',
  },
  '/radiation-sample': {
    title: 'Radiation Dose Examples',
    desc: 'Reference radiation levels of everyday objects and activities to understand daily exposure',
  },
  '/math-equation-3d': {
    title: '3D Math Equation Plotter',
    desc: 'Visualize 3D parametric equations, implicit surfaces, and mathematical functions interactively',
  },
  '/algorithm-visualization': {
    title: 'Algorithm Visualizer',
    desc: 'Interactive step-by-step visualization of sorting, searching, and other classic algorithms',
  },
  '/land-area': {
    title: 'Land Area & Mu Calculator',
    desc: 'Calculate land area in mu, square meters, hectares, and square kilometers from length and width',
  },
  '/backend-docs': {
    title: 'Backend Dev Docs',
    desc: 'Structured backend engineering guides covering MongoDB, Docker, Go, Redis, and more',
  },
  '/logic-training': {
    title: 'Logic Thinking Trainer',
    desc: 'Practice truth-teller puzzles, logical reasoning, math riddles, and sequence challenges',
  },
  '/countdown-timer': {
    title: 'Countdown Timer',
    desc: 'Customizable countdown timer with start, pause, and reset for studying, work, and workouts',
  },
  '/pomodoro-timer': {
    title: 'Pomodoro Timer',
    desc: 'Focus timer with customizable work, short break, and long break cycles',
  },
  '/arithmetic-practice': {
    title: 'Elementary Math Practice',
    desc: 'Generate and auto-grade addition, subtraction, and mixed arithmetic exercises for kids',
  },
  '/zodiac-fortune': {
    title: 'Zodiac Horoscope',
    desc: 'Determine your zodiac sign by birthdate and view daily, weekly, and monthly horoscopes',
  },
  '/bagua-fortune': {
    title: 'Bagua & Zodiac Fortune',
    desc: 'Generate Chinese zodiac, Bagua hexagrams, five elements, and lucky colors/directions from birthdate',
  },
  '/mao-quotes': {
    title: 'Selected Mao Quotes',
    desc: 'Curated quotes from the Selected Works of Mao Zedong displayed on shareable cards',
  },
  '/world-records': {
    title: 'World Records Explorer',
    desc: 'Browse world records across geography, countries, architecture, nature, science, and culture',
  },
  '/flashcards': {
    title: 'Spaced Repetition Flashcards',
    desc: 'Anki-style SM-2 spaced repetition flashcard system to create decks and boost long-term memory',
  },
  '/calculator': {
    title: 'Scientific Calculator',
    desc: 'Scientific calculator with trigonometry, logarithms, history, memory, and base 2/8/10/16 conversion',
  },
  '/compound-interest': {
    title: 'Compound Interest Calculator',
    desc: 'Calculate compound growth with regular contributions, compare simple interest, and view yearly charts',
  },
  '/mortgage': {
    title: 'Mortgage Calculator',
    desc: 'Calculate monthly payments, total interest, and amortization schedules for equal principal or installment loans',
  },
  '/income-tax': {
    title: 'Income Tax Calculator',
    desc: 'Calculate monthly China individual income tax and take-home pay with cumulative withholding breakdown',
  },
  '/date-calc': {
    title: 'Date Calculator',
    desc: 'Calculate days between dates, add or subtract days/weeks/months/years, and count workdays',
  },
  '/timezone-converter': {
    title: 'World Timezone Converter',
    desc: 'Live world clocks with timeline scrubbing, automatic DST handling, and multi-timezone meeting tables',
  },
  '/lunar-calendar': {
    title: 'Chinese Lunar Calendar',
    desc: 'Gregorian-lunar calendar showing heavenly stems, zodiac, solar terms, and lunar birthday lookup',
  },
  '/bmi': {
    title: 'BMI Calculator',
    desc: 'Calculate Body Mass Index and healthy weight range based on Chinese adult health standards',
  },
  '/age-calc': {
    title: 'Age Calculator',
    desc: 'Calculate exact age, Chinese nominal age, zodiac, days lived, next birthday countdown, and milestones',
  },
  '/gross-margin': {
    title: 'Gross Margin Calculator',
    desc: 'Calculate gross profit margin, reverse-calculate target pricing, and find break-even revenue',
  },

  // Image & Media Tools
  '/pdf-to-image': {
    title: 'PDF to Image Converter',
    desc: 'Convert multi-page PDF files into high-resolution images online',
  },
  '/qrcode': {
    title: 'QR Code Generator',
    desc: 'Generate customizable QR codes with logos, transparent backgrounds, and artistic styles',
  },
  '/qrcode-scan': {
    title: 'QR Code Scanner',
    desc: 'Decode QR codes online via webcam, image upload, or drag-and-drop',
  },
  '/texttoimg': {
    title: 'Text to Image Generator',
    desc: 'Convert text into stylish long images with customizable typography layouts',
  },
  '/imgcut': {
    title: 'Image Splitter',
    desc: 'Split images into 2x2, 3x3, 4x4, or custom row and column grids',
  },
  '/img-puzzle': {
    title: 'Photo Collage Maker',
    desc: 'Combine multiple photos into grids, strips, film posters, heart, or circle collage templates',
  },
  '/imagetobase64': {
    title: 'Image ↔ Base64 Converter',
    desc: 'Convert images to Base64 strings and decode Base64 back to images',
  },
  '/image-compress': {
    title: 'Image Compressor',
    desc: 'Compress images online with adjustable quality to reduce file size',
  },
  '/imgcompress': {
    title: 'Image Compressor',
    desc: 'Compress PNG, JPG, and WebP images locally in browser',
  },
  '/skill-poster': {
    title: 'Service Poster Generator',
    desc: 'Create HD promotional posters for Xianyu skill services using customizable templates',
  },
  '/video-to-gif': {
    title: 'Video to GIF Converter',
    desc: 'Convert video clips to GIF locally with custom frame rate, dimensions, and quality',
  },
  '/screen-recorder': {
    title: 'Screen Recorder',
    desc: 'Record screen, window, or browser tab with system and mic audio locally without uploading',
  },
  '/id-photo': {
    title: 'ID Photo Maker',
    desc: 'Create 1-inch, 2-inch, passport, and ID photos with perspective crop and JPG/PNG export',
  },
  '/img-convert': {
    title: 'PNG / JPG Converter',
    desc: 'Convert between PNG and JPG locally with quality control and live comparison',
  },
  '/img-watermark': {
    title: 'Image Watermark Tool',
    desc: 'Add text or image watermarks to photos with customizable position, opacity, and scale',
  },
  '/old-photo-caption': {
    title: 'Retro Photo Captioner',
    desc: 'Add nostalgic Chinese commemorative caption banners to photos with presets and custom colors',
  },
  '/line-art': {
    title: 'Photo to Line Art',
    desc: 'Convert photos and illustrations into black-and-white line art locally with adjustable stroke thickness',
  },
  '/image-color-count': {
    title: 'Image Color Counter',
    desc: 'Count unique colors in an image with quantization, Top N palette preview, and JSON/CSV export',
  },
  '/doodle-pad': {
    title: 'Infinite Doodle Board',
    desc: 'Infinite canvas drawing pad with pan/zoom, stylus pressure, undo/redo, and transparent PNG export',
  },
  '/favicon-generator': {
    title: 'Favicon Generator',
    desc: 'Generate 16–512px web icons, Apple Touch icons, and multi-size favicon.ico from any image',
  },
  '/image-exif': {
    title: 'Image EXIF Viewer & Remover',
    desc: 'Inspect photo EXIF camera metadata and GPS coordinates, or strip all metadata for privacy',
  },
  '/image-palette': {
    title: 'Image Color Palette Extractor',
    desc: 'Extract dominant color palettes from images using median cut and copy HEX codes in one click',
  },
  '/grid-image-cut': {
    title: '9-Grid Image Cutter',
    desc: 'Slice a photo into 3x3 or 4x4 square grids with spacing preview and ZIP download',
  },
  '/svg-to-image': {
    title: 'SVG to JPG/PNG Converter',
    desc: 'Convert SVG files or code to JPG/PNG with 0.5x–4x scaling, custom width, and transparency',
  },
  '/pdf-merge-split': {
    title: 'PDF Merge & Split',
    desc: 'Merge, rotate, reorder, split PDFs, or combine images into PDF locally in your browser',
  },
  '/svg-optimizer': {
    title: 'SVG Optimizer & Compressor',
    desc: 'Strip comments and redundant attributes from SVG, compare sizes, and copy SVG, Data URI, or CSS',
  },
  '/barcode-generator': {
    title: 'Barcode Generator',
    desc: 'Generate CODE128, EAN-13, EAN-8, UPC-A, CODE39, and ITF-14 barcodes with PNG/SVG and batch ZIP export',
  },
  '/pdf-watermark': {
    title: 'PDF Text Watermark',
    desc: 'Add tiled or centered diagonal text watermarks to PDFs locally without uploading',
  },
  '/signature-pad': {
    title: 'Electronic Signature Pad',
    desc: 'Draw smooth handwritten signatures with mouse or touch and export auto-cropped PNG or SVG',
  },
  '/screenshot-mockup': {
    title: 'Screenshot Mockup Beautifier',
    desc: 'Wrap screenshots in gradient backgrounds, macOS window frames, rounded corners, and soft shadows',
  },
  '/color-contrast': {
    title: 'WCAG Color Contrast Checker',
    desc: 'Check foreground and background contrast ratios against W3C WCAG 2.1 AA/AAA accessibility standards',
  },
  '/video-frame-capture': {
    title: 'Video Frame Extractor',
    desc: 'Scrub local videos frame by frame and export lossless PNG/JPG thumbnails or batch ZIPs',
  },
  '/ascii-art': {
    title: 'Image to ASCII Art',
    desc: 'Convert images into color or monochrome ASCII and block-character art locally in real time',
  },
  '/pixel-art': {
    title: 'Pixel Art Editor',
    desc: 'Retro pixel art canvas supporting 16x16 to 32x32 grids, bucket fill, mirror symmetry, and HD PNG export',
  },

  // Data & Charts
  '/bar': {
    title: 'Bar Chart Maker',
    desc: 'Create customizable static or animated bar charts easily from tabular data',
  },
  '/line': {
    title: 'Line Chart Maker',
    desc: 'Create customizable static or animated line charts easily from tabular data',
  },
  '/pie': {
    title: 'Pie Chart Maker',
    desc: 'Create customizable static or animated pie charts easily from tabular data',
  },
  '/scatter': {
    title: 'Scatter Plot Maker',
    desc: 'Create customizable static or animated scatter plots easily from tabular data',
  },
  '/mermaid-editor': {
    title: 'Mermaid Diagram Editor',
    desc: 'Write and render Mermaid flowcharts, sequence, ER, Gantt, and mindmap diagrams with PNG/SVG export',
  },

  // Fun & Games
  '/snake': {
    title: 'Snake Game',
    desc: 'Classic Snake arcade game with keyboard controls to test your reflexes',
  },
  '/memory': {
    title: 'Memory Card Match',
    desc: 'Flip cards and match identical pairs to test your memory',
  },
  '/tetris': {
    title: 'Tetris',
    desc: 'Classic Tetris block-stacking puzzle game for spatial thinking and speed',
  },
  '/whackamole': {
    title: 'Whack-a-Mole',
    desc: 'Classic Whack-a-Mole game testing reaction speed and hand-eye coordination',
  },
  '/game2048': {
    title: '2048 Game',
    desc: 'Classic 2048 sliding number puzzle game',
  },
  '/minesweeper': {
    title: 'Minesweeper',
    desc: 'Classic Minesweeper logic puzzle game',
  },
  '/puzzle': {
    title: 'Sliding Number Puzzle',
    desc: 'Classic Klotski / 15-puzzle sliding number game',
  },
  '/sudoku': {
    title: 'Sudoku',
    desc: 'Classic Sudoku number placement logic puzzle',
  },
  '/ai-gomoku': {
    title: 'AI Gomoku',
    desc: 'Play Five in a Row (Gomoku) against an intelligent AI opponent',
  },
  '/gomoku-online': {
    title: 'Online Multiplayer Gomoku',
    desc: 'Real-time 2-player online Gomoku with rooms, undo requests, and chat',
  },
  '/guess-number': {
    title: 'Guess the Number',
    desc: 'Classic number guessing game to find the secret number between 1 and 100',
  },
  '/number-memory': {
    title: 'Number Sequence Memory',
    desc: 'Memorize number positions and click them in order to challenge your short-term memory',
  },
  '/hundred-billion': {
    title: 'Spend 10 Billion',
    desc: 'Simulate spending 10 billion RMB on real estate, cars, and businesses',
  },
  '/temp-chat': {
    title: 'Temporary Chat Room',
    desc: 'Ephemeral online chat room with no sign-up and no data storage',
  },
  '/flip-clock': {
    title: 'Flip Clock',
    desc: 'Classic full-screen 3D flip clock displaying live time and date',
  },
  '/led-display': {
    title: 'LED Scroller Display',
    desc: 'Customizable LED marquee banner with text, color, speed, glow, and dot-matrix effects',
  },
  '/confession-wall': {
    title: 'Anonymous Confession Wall',
    desc: 'Post anonymous notes, send likes or hugs, and watch live floating messages',
  },
  '/life-trajectory': {
    title: 'Life Trajectory',
    desc: 'Private micro-journal to log moments with one sentence and an emoji',
  },
  '/retirement-countdown': {
    title: 'Retirement Countdown',
    desc: 'Live countdown to retirement based on birthdate, start date, and target age with a work-life grid',
  },
  '/generation-calculator': {
    title: 'Chinese Kinship Calculator',
    desc: 'Interactive family tree to calculate Chinese relative titles, generations, and reverse addressing',
  },
  '/lights-out': {
    title: 'Lights Out Puzzle',
    desc: 'Classic Lights Out puzzle on 5x5 to 8x8 grids—toggle neighbors to turn off every light',
  },
  '/make24': {
    title: '24 Game',
    desc: 'Combine 4 cards using +, -, ×, ÷ and parentheses to make 24 with hints and streaks',
  },
  '/tic-tac-toe': {
    title: 'Tic-Tac-Toe',
    desc: 'Classic Tic-Tac-Toe with 3 AI difficulty levels and local 2-player mode',
  },
  '/lucky-wheel': {
    title: 'Lucky Spin Wheel',
    desc: 'Create a custom prize wheel, spin to pick winners, and track or auto-remove results',
  },
  '/wooden-fish': {
    title: 'Electronic Wooden Fish',
    desc: 'Cyber stress-relief wooden fish with Web Audio synthesis, custom floating text, and auto-tap',
  },
  '/white-noise': {
    title: 'Focus White Noise Mixer',
    desc: 'Synthesize rain, ocean, wind, campfire, and ambient sounds locally with multi-track mixing and timer',
  },
  '/falling-sand': {
    title: 'Falling Sand Sandbox',
    desc: '2D pixel physics sandbox to draw sand, water, wood, fire, acid, and stone and watch reactions',
  },
  '/reaction-test': {
    title: 'Human Benchmark Test',
    desc: 'Test millisecond visual reaction time, 5-second CPS click speed, and color sensitivity',
  },
  '/fake-screen': {
    title: 'Fake Update Screen',
    desc: 'Full-screen prank simulator for Windows 11 update, BSOD, macOS upgrade, and hacker terminal',
  },
  '/life-weeks': {
    title: 'Life in Weeks',
    desc: 'Visualize your entire life as a grid of weeks showing time lived, remaining weeks, and life stages',
  },
  '/bubble-wrap': {
    title: 'Infinite Bubble Wrap',
    desc: 'Endless stress-relief digital bubble wrap with pop sound effects, haptics, and auto-refill',
  },
  '/fireworks-sim': {
    title: 'Night Sky Fireworks',
    desc: 'Interactive particle fireworks simulator with chrysanthemum, heart, ring, and auto-show modes',
  },
  '/game-of-life': {
    title: "Conway's Game of Life",
    desc: 'Classic cellular automaton sandbox with hand-drawing, speed control, and preset patterns',
  },

  // Random & Choice
  '/random': {
    title: 'Random Number Generator',
    desc: 'Generate random numbers within a custom range for draws and roll calls',
  },
  '/decision': {
    title: 'Decision Maker',
    desc: 'Let the tool randomly pick what to eat or do next from your custom options',
  },
  '/coin': {
    title: 'Coin Flipper',
    desc: 'Flip a virtual coin online to settle tough choices',
  },
  '/dice': {
    title: 'Dice Roller',
    desc: 'Roll one or multiple virtual dice online',
  },
  '/chinese-name': {
    title: 'Random Chinese Name Generator',
    desc: 'Generate random Chinese names in batch by gender and surname type for testing or writing',
  },
  '/roll-call': {
    title: 'Random Name Picker',
    desc: 'Import a roster for rolling call-outs with multi-pick, no-repeat mode, and history',
  },

  // Lookup & Utilities
  '/ip': {
    title: 'IP Address Lookup',
    desc: 'Query IP address geolocation and network information online',
  },
  '/webinfo': {
    title: 'Website Favicon & Meta Lookup',
    desc: 'Fetch a website logo, favicon, title, keywords, and meta description',
  },
  '/numbertochinese': {
    title: 'RMB Uppercase Converter',
    desc: 'Convert numbers to Chinese RMB uppercase financial characters and vice versa',
  },
  '/barrage': {
    title: 'Handheld Scrolling Banner',
    desc: 'Full-screen scrolling marquee text for concerts and events',
  },
  '/palettes': {
    title: 'Color Palettes',
    desc: 'Curated solid colors, gradients, color scales, and design color schemes',
  },
  '/colorpicker': {
    title: 'Color Picker & Converter',
    desc: 'Pick colors and convert between HEX, RGB, HSL, and CSS formats',
  },
  '/company-compare': {
    title: 'Job Offer & Company Comparator',
    desc: 'Compare companies across salary, benefits, and work-life balance with saved history',
  },
  '/minimum-wage': {
    title: 'China Minimum Wage Lookup',
    desc: 'Browse the latest monthly and hourly minimum wage standards across Chinese provinces and cities',
  },
  '/phone-directory': {
    title: 'Public Phone Directory',
    desc: 'Quick lookup for government agencies, public services, and emergency hotlines',
  },
  '/video-parser': {
    title: 'VIP Video Parser',
    desc: 'Parse video links from Tencent Video, iQIYI, Youku, Mango TV, and other platforms',
  },
  '/travel-map': {
    title: 'Travel Route Map',
    desc: 'Plan routes on Tianditu, pin campsites and viewpoints with elevation, and share maps',
  },
  '/music-playlist': {
    title: 'Music Playlist Manager',
    desc: 'Upload lossless MP3/M4A/WAV tracks to R2, organize playlists, and share public listening links',
  },
  '/audio-clipper': {
    title: 'Audio Clipper',
    desc: 'Trim audio visually with Web Audio waveforms, fade in/out, and local MP3/OGG/WAV export',
  },
  '/split-bill': {
    title: 'Bill Splitter (AA)',
    desc: 'Split group expenses for trips or dinners with minimal transfer calculation and chat summary copy',
  },
  '/screen-test': {
    title: 'Screen Dead Pixel & Hz Test',
    desc: 'Test monitors for dead pixels, backlight bleed, 256-level grayscale, and live refresh rate (Hz)',
  },
  '/keyboard-test': {
    title: 'Keyboard & Typing Speed Test',
    desc: 'Test every key, N-key rollover (NKRO), key codes, and measure English/Chinese WPM typing speed',
  },

  // AI Tools
  '/aihub': {
    title: 'AI Tools Directory',
    desc: 'Curated directory of third-party AI tools organized by category',
  },
  '/ai-variable-name': {
    title: 'AI Variable Namer',
    desc: 'Generate clean variable names from descriptions in multiple naming conventions and languages',
  },
  '/ai-name': {
    title: 'AI Chinese Name Generator',
    desc: 'Generate thoughtful Chinese names with explanations based on surname, length, and gender',
  },
  '/ai-translate': {
    title: 'AI Translator',
    desc: 'Multi-language AI translation with automatic source language detection',
  },
  '/ai-elementary-essay': {
    title: 'AI Elementary Essay Writer',
    desc: 'Generate age-appropriate elementary school essays by grade, genre, and keywords',
  },
  '/ai-daily-motivation': {
    title: 'AI Daily Motivation',
    desc: 'Generate daily inspirational quotes and pep talks in multiple styles',
  },
  '/ai-chat': {
    title: 'AI Chat Assistant',
    desc: 'Multi-turn AI chat assistant for fast, accurate answers',
  },
  '/ai-interview': {
    title: 'AI Mock Interview',
    desc: 'Simulate real job interviews across roles to practice and improve your answers',
  },
  '/ai-prompt': {
    title: 'AI Prompt Library',
    desc: 'Curated AI prompts for writing, coding, creativity, and analysis',
  },
  '/ai-text-to-video': {
    title: 'AI Text to Video',
    desc: 'Generate 5–15s AI videos with custom aspect ratios and automatic prompt enhancement',
  },
  '/ai-image-edit': {
    title: 'AI Image Editor',
    desc: 'Generate or edit images from text prompts and uploaded reference photos',
  },
  '/ai-media-works': {
    title: 'AI Media Gallery',
    desc: 'Daily updated gallery of AI-generated images and videos filterable by category and type',
  },
  '/my-ai-creations': {
    title: 'My AI Creations',
    desc: 'View and manage your private AI-generated images grouped by prompt task',
  },
  '/ai-outfit': {
    title: 'AI Outfit Stylist',
    desc: 'Upload a portrait and optional clothing photo for AI outfit styling or virtual try-on',
  },

  // Curated Sites
  '/good-sites': {
    title: 'Curated Websites',
    desc: 'Handpicked directory of useful websites and online services by category',
  },

  // Content & Notes
  '/password-manager': {
    title: 'Password Manager',
    desc: 'Secure AES-encrypted password vault with groups and notes',
  },
  '/userinfo/todos': {
    title: 'Todo List',
    desc: 'Manage daily tasks with priorities and due-date reminders',
  },
  '/todos': {
    title: 'Todo List',
    desc: 'Manage daily tasks and to-do lists',
  },
  '/resume': {
    title: 'Resume Builder',
    desc: 'Create, manage, and securely store personal resumes with multiple templates',
  },
  '/notes': {
    title: 'Cloud Notes',
    desc: 'Create, edit, and securely store personal notes online',
  },
  '/qa': {
    title: 'Q&A Page Builder',
    desc: 'Create customizable Q&A pages with custom headers, footers, and public share links',
  },
  '/weight-tracker': {
    title: 'Weight Tracker',
    desc: 'Track family weight trends with charts, automatic BMI calculation, and statistics',
  },
  '/habit-tracker': {
    title: 'Habit Tracker',
    desc: 'Daily habit check-ins with GitHub-style heatmaps, streaks, cloud sync, and public boards',
  },
  '/bookmarks': {
    title: 'Bookmarks & Read Later',
    desc: 'Save and organize links with tags, reading status, and search filters',
  },
  '/letter-writer': {
    title: 'Online Letter Writer',
    desc: 'Write letters on beautiful stationery themes and share permanent unique links',
  },
  '/season-scenery': {
    title: 'Four Seasons Scenery',
    desc: 'Explore seasonal landscape photography across China throughout the year',
  },
  '/height-tracker': {
    title: 'Height Tracker',
    desc: 'Track family height growth with trend charts, growth rate analysis, and milestones',
  },
  '/salary-tracker': {
    title: 'Salary Growth Tracker',
    desc: 'Log salary changes, plot growth curves, and calculate raises and annualized growth',
  },
  '/fixed-expenses': {
    title: 'Monthly Fixed Expenses',
    desc: 'Track recurring bills like rent, subscriptions, and loans with monthly totals and due reminders',
  },
  '/price-comparison': {
    title: 'Price Comparison Tracker',
    desc: 'Compare product prices across platforms, find the lowest final price, and track total savings',
  },
  '/shopping-list': {
    title: 'Shopping List',
    desc: 'Create shopping lists with quantities, estimated vs. actual costs, check-off, and export',
  },
  '/food-log': {
    title: 'Daily Food Log',
    desc: 'Log breakfast, lunch, dinner, and snacks with optional calorie estimates and daily totals',
  },
}

/**
 * Localize a category name based on current locale
 */
export function localizeCategoryName(cateIdOrName: number | string | undefined, fallbackName: string): string {
  if (!isEnglish()) return fallbackName
  if (typeof cateIdOrName === 'number' && categoryEnById[cateIdOrName]) {
    return categoryEnById[cateIdOrName]
  }
  if (typeof cateIdOrName === 'string' && categoryEnByName[cateIdOrName]) {
    return categoryEnByName[cateIdOrName]
  }
  if (fallbackName && categoryEnByName[fallbackName]) {
    return categoryEnByName[fallbackName]
  }
  return fallbackName
}

/**
 * Localize a tool title based on current locale
 */
export function localizeToolTitle(url: string, fallbackTitle: string): string {
  if (!isEnglish()) return fallbackTitle
  const key = normalizeToolUrl(url)
  return toolEnMap[key]?.title || fallbackTitle
}

/**
 * Localize a tool description based on current locale
 */
export function localizeToolDesc(url: string, fallbackDesc: string): string {
  if (!isEnglish()) return fallbackDesc
  const key = normalizeToolUrl(url)
  return toolEnMap[key]?.desc || fallbackDesc
}

/**
 * Return a localized shallow copy of a tool item
 */
export function localizeTool(tool: ToolsInfo): ToolsInfo {
  if (!isEnglish()) return tool
  return {
    ...tool,
    title: localizeToolTitle(tool.url, tool.title),
    desc: localizeToolDesc(tool.url, tool.desc),
    cate: localizeCategoryName(tool.cateId ?? tool.cate, tool.cate),
  }
}

/**
 * Return a localized shallow copy of a category with its tools
 */
export function localizeCategory(cate: ToolCate): ToolCate {
  if (!isEnglish()) return cate
  return {
    ...cate,
    title: localizeCategoryName(cate.id, cate.title),
    cate: localizeCategoryName(cate.id, cate.cate || cate.title),
    list: Array.isArray(cate.list) ? cate.list.map(localizeTool) : [],
  }
}
