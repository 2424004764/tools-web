INSERT INTO tool_features (id,title,url,category_id,category_name,description,logo,sort_order,is_enabled,created_at,updated_at)
VALUES ('privacy-mask-2026-12-27','截图隐私遮挡','/privacy-mask/',5,'图片处理','框选遮挡截图敏感信息并复制或下载','',247,1,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)
ON CONFLICT(url) DO UPDATE SET title=excluded.title,category_id=excluded.category_id,category_name=excluded.category_name,description=excluded.description,updated_at=excluded.updated_at;
INSERT INTO tool_features (id,title,url,category_id,category_name,description,logo,sort_order,is_enabled,created_at,updated_at)
VALUES ('excel-compare-2026-12-27','Excel 两表核对','/excel-compare/',3,'文本处理','按匹配列核对两份表格并导出差异','',248,1,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)
ON CONFLICT(url) DO UPDATE SET title=excluded.title,category_id=excluded.category_id,category_name=excluded.category_name,description=excluded.description,updated_at=excluded.updated_at;
INSERT INTO tool_features (id,title,url,category_id,category_name,description,logo,sort_order,is_enabled,created_at,updated_at)
VALUES ('subtitle-timing-2026-12-27','字幕时间轴调整','/subtitle-timing/',15,'音视频工具','调整 SRT 和 VTT 字幕时间并导出','',249,1,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)
ON CONFLICT(url) DO UPDATE SET title=excluded.title,category_id=excluded.category_id,category_name=excluded.category_name,description=excluded.description,updated_at=excluded.updated_at;
INSERT INTO tool_features (id,title,url,category_id,category_name,description,logo,sort_order,is_enabled,created_at,updated_at)
VALUES ('batch-rename-2026-12-27','批量文件重命名','/batch-rename/',7,'其他工具','批量预览文件名并打包下载','',250,1,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)
ON CONFLICT(url) DO UPDATE SET title=excluded.title,category_id=excluded.category_id,category_name=excluded.category_name,description=excluded.description,updated_at=excluded.updated_at;
INSERT INTO tool_features (id,title,url,category_id,category_name,description,logo,sort_order,is_enabled,created_at,updated_at)
VALUES ('json-schema-2026-12-27','JSON Schema 校验','/json-schema/',2,'开发运维','使用 JSON Schema 校验数据并定位错误','',251,1,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)
ON CONFLICT(url) DO UPDATE SET title=excluded.title,category_id=excluded.category_id,category_name=excluded.category_name,description=excluded.description,updated_at=excluded.updated_at;
INSERT INTO tool_features (id,title,url,category_id,category_name,description,logo,sort_order,is_enabled,created_at,updated_at)
VALUES ('calendar-ics-2026-12-27','日历邀请生成器','/calendar-ics/',7,'其他工具','生成包含时区和活动信息的 ICS 日历邀请','',252,1,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)
ON CONFLICT(url) DO UPDATE SET title=excluded.title,category_id=excluded.category_id,category_name=excluded.category_name,description=excluded.description,updated_at=excluded.updated_at;
INSERT INTO tool_features (id,title,url,category_id,category_name,description,logo,sort_order,is_enabled,created_at,updated_at)
VALUES ('image-ocr-2026-12-27','图片文字识别 OCR','/image-ocr/',5,'图片处理','在浏览器本地识别图片中的中英文文字','',253,1,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)
ON CONFLICT(url) DO UPDATE SET title=excluded.title,category_id=excluded.category_id,category_name=excluded.category_name,description=excluded.description,updated_at=excluded.updated_at;
