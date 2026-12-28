-- Permanently retire the OCR tool and remove its menu, favorites and usage entries.
DELETE FROM user_favorite_tools WHERE lower(rtrim(tool_url, '/')) = '/image-ocr';
DELETE FROM tool_usage_records WHERE lower(rtrim(tool_url, '/')) = '/image-ocr';
DELETE FROM tool_models WHERE lower(rtrim(tool_url, '/')) = '/image-ocr';
DELETE FROM comments WHERE lower(rtrim(page_path, '/')) = '/image-ocr';
DELETE FROM feedback WHERE lower(rtrim(page_url, '/')) = '/image-ocr';
DELETE FROM tool_features WHERE lower(rtrim(url, '/')) = '/image-ocr' OR id = 'image-ocr-2026-12-27';
