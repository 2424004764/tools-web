-- Permanently retire this tool and remove its menu, favorites and usage entries.
DELETE FROM user_favorite_tools WHERE lower(rtrim(tool_url, '/')) = '/batch-rename';
DELETE FROM tool_usage_records WHERE lower(rtrim(tool_url, '/')) = '/batch-rename';
DELETE FROM tool_models WHERE lower(rtrim(tool_url, '/')) = '/batch-rename';
DELETE FROM comments WHERE lower(rtrim(page_path, '/')) = '/batch-rename';
DELETE FROM feedback WHERE lower(rtrim(page_url, '/')) = '/batch-rename';
DELETE FROM tool_features WHERE lower(rtrim(url, '/')) = '/batch-rename' OR id = 'batch-rename-2026-12-27';
