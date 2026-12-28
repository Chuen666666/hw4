<?php

declare(strict_types=1);

const ANNOTATION_TABLE = '`1151538_hw4`';
const ANNOTATION_FIELDS = 'folder, filename, name, xmin, ymin, xmax, ymax, valid';

class HttpError extends RuntimeException
{
}

function database(): PDO
{
    $host = getenv('HW4_DB_HOST') ?: '127.0.0.1';
    $port = getenv('HW4_DB_PORT') ?: '3306';
    $name = getenv('HW4_DB_NAME') ?: 'hw4';
    $user = getenv('HW4_DB_USER') ?: 'root';
    $password = (string) getenv('HW4_DB_PASSWORD');

    return new PDO(
        "mysql:host={$host};port={$port};dbname={$name};charset=utf8mb4",
        $user,
        $password,
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]
    );
}

function query(PDO $db, string $sql, array $parameters): PDOStatement
{
    $statement = $db->prepare($sql);
    $statement->execute($parameters);

    return $statement;
}

function jsonResponse(array $body, int $status = 200): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
}

function staleResponse(array $current): void
{
    jsonResponse(['error' => '資料已更新，請查看最新標註。', 'annotation' => $current], 409);
}

function filename(mixed $value): string
{
    if (!is_string($value) || $value === '' || mb_strlen($value, 'UTF-8') > 24) {
        throw new HttpError('圖片檔名無效。', 400);
    }

    return $value;
}

function hasBox(array $row): bool
{
    return isset($row['xmin'], $row['ymin'], $row['xmax'], $row['ymax'])
        && $row['xmin'] >= 0 && $row['ymin'] >= 0
        && $row['xmax'] > $row['xmin'] && $row['ymax'] > $row['ymin'];
}

function complete(array $row): bool
{
    return hasBox($row) && isset($row['name']) && preg_match('/[^\s\p{Z}]/u', $row['name']) === 1;
}

function objectName(mixed $value): string
{
    $name = is_string($value) ? preg_replace('/^[\s\p{Z}]+|[\s\p{Z}]+$/u', '', $value) : null;
    if ($name === null || $name === '' || mb_strlen($name, 'UTF-8') > 24 || preg_match('/[\p{Cc}\x{FFFE}\x{FFFF}]/u', $name)) {
        throw new HttpError('物件名稱須為 1 至 24 個可用於 XML 的字元。', 422);
    }

    return $name;
}

function vocXml(array $row): string
{
    $xml = new DOMDocument('1.0', 'UTF-8');
    $xml->formatOutput = true;
    $root = $xml->appendChild($xml->createElement('annotation'));
    foreach (['folder', 'filename'] as $field) {
        $root->appendChild($xml->createElement($field))->appendChild($xml->createTextNode($row[$field]));
    }

    if ($row['xmin'] !== null) {
        $object = $root->appendChild($xml->createElement('object'));
        if ($row['name'] !== null) {
            $object->appendChild($xml->createElement('name'))->appendChild($xml->createTextNode($row['name']));
        }

        $box = $object->appendChild($xml->createElement('bndbox'));
        foreach (['xmin', 'ymin', 'xmax', 'ymax'] as $field) {
            if ($row[$field] !== null) {
                $box->appendChild($xml->createElement($field))
                    ->appendChild($xml->createTextNode((string) $row[$field]));
            }
        }
    }

    return $xml->saveXML();
}

function annotation(array $row): array
{
    $data = [
        'folder' => $row['folder'],
        'filename' => $row['filename'],
        'name' => $row['name'],
        'xmin' => $row['xmin'] === null ? null : (int) $row['xmin'],
        'ymin' => $row['ymin'] === null ? null : (int) $row['ymin'],
        'xmax' => $row['xmax'] === null ? null : (int) $row['xmax'],
        'ymax' => $row['ymax'] === null ? null : (int) $row['ymax'],
        'valid' => (int) $row['valid'] === 1,
    ];
    $data['version'] = hash('sha256', json_encode($data, JSON_THROW_ON_ERROR));
    $data['xml'] = vocXml($row);

    return $data;
}

function findImage(PDO $db, string $filename, bool $forUpdate = false): array
{
    $sql = 'SELECT ' . ANNOTATION_FIELDS . ', image_data FROM ' . ANNOTATION_TABLE . ' WHERE filename = ?';
    if ($forUpdate) {
        $sql .= ' FOR UPDATE';
    }
    $row = query($db, $sql, [$filename])->fetch();
    if ($row === false) {
        throw new HttpError('找不到這張圖片。', 404);
    }

    return $row;
}

function readRequest(PDO $db): void
{
    switch ($_GET['action'] ?? 'next') {
        case 'next':
            $row = $db->query(
                'SELECT ' . ANNOTATION_FIELDS . ' FROM ' . ANNOTATION_TABLE
                . ' WHERE COALESCE(valid, 0) <> 1 ORDER BY filename LIMIT 1'
            )->fetch();
            jsonResponse(['annotation' => $row === false ? null : annotation($row)]);

            return;

        case 'image':
            $row = findImage($db, filename($_GET['filename'] ?? null));
            header('Content-Type: image/jpeg');
            echo $row['image_data'];

            return;

        case 'download':
            $row = findImage($db, filename($_GET['filename'] ?? null));
            $current = annotation($row);
            if (isset($_GET['version']) && $_GET['version'] !== $current['version']) {
                staleResponse($current);

                return;
            }
            if (!complete($row)) {
                throw new HttpError('請先完成兩個座標和物件名稱。', 409);
            }
            $base = pathinfo($row['filename'], PATHINFO_FILENAME) . '.xml';
            header('Content-Type: application/xml; charset=utf-8');
            header("Content-Disposition: attachment; filename*=UTF-8''" . rawurlencode($base));
            echo $current['xml'];

            return;

        default:
            throw new HttpError('找不到這個功能。', 404);
    }
}

function clickPosition(array $request, string $image): array
{
    $dimensions = getimagesizefromstring($image);
    if ($dimensions === false) {
        throw new HttpError('圖片無法讀取。', 500);
    }

    $x = $request['x'] ?? null;
    $y = $request['y'] ?? null;
    if (!is_int($x) || !is_int($y) || $x < 0 || $y < 0 || $x >= $dimensions[0] || $y >= $dimensions[1]) {
        throw new HttpError('請在圖片範圍內選擇座標。', 422);
    }

    return [$x, $y];
}

function updateAnnotation(PDO $db, array $row, array $request): void
{
    $filename = $row['filename'];
    switch ($request['action'] ?? null) {
        case 'first':
            if ($row['xmin'] !== null || $row['ymin'] !== null) {
                throw new HttpError('已有左上角座標。', 409);
            }
            [$x, $y] = clickPosition($request, $row['image_data']);
            query(
                $db,
                'UPDATE ' . ANNOTATION_TABLE . ' SET xmin = ?, ymin = ? WHERE filename = ?',
                [$x, $y, $filename]
            );

            return;

        case 'second':
            if (!isset($row['xmin'], $row['ymin']) || $row['xmax'] !== null || $row['ymax'] !== null) {
                throw new HttpError('請先選擇左上角，或重置目前的標註。', 409);
            }
            [$x, $y] = clickPosition($request, $row['image_data']);
            if ($x <= $row['xmin'] || $y <= $row['ymin']) {
                throw new HttpError('第二點必須位於第一點的右下方。', 422);
            }
            query(
                $db,
                'UPDATE ' . ANNOTATION_TABLE . ' SET xmax = ?, ymax = ? WHERE filename = ?',
                [$x, $y, $filename]
            );
            // Support cached clients that still submit the second point and name together.
            if (array_key_exists('name', $request)) {
                $row['xmax'] = $x;
                $row['ymax'] = $y;
                saveObjectName($db, $row, $request['name']);
            }

            return;

        case 'name':
            saveObjectName($db, $row, $request['name'] ?? null);

            return;

        case 'cancel-second':
            if (!hasBox($row) || $row['name'] !== null) {
                throw new HttpError('這筆標註目前沒有待命名的右下角。', 409);
            }
            query(
                $db,
                'UPDATE ' . ANNOTATION_TABLE . ' SET xmax = NULL, ymax = NULL WHERE filename = ?',
                [$filename]
            );

            return;

        case 'reset':
            query(
                $db,
                'UPDATE ' . ANNOTATION_TABLE . ' SET xmin = NULL, ymin = NULL, xmax = NULL, ymax = NULL, name = NULL'
                . ' WHERE filename = ?',
                [$filename]
            );

            return;

        case 'confirm':
            if (!complete($row)) {
                throw new HttpError('請先完成兩個座標和物件名稱。', 422);
            }
            query($db, 'UPDATE ' . ANNOTATION_TABLE . ' SET valid = 1 WHERE filename = ?', [$filename]);

            return;

        default:
            throw new HttpError('找不到這個功能。', 404);
    }
}

function saveObjectName(PDO $db, array $row, mixed $name): void
{
    if (!hasBox($row) || $row['name'] !== null) {
        throw new HttpError('請先選擇兩個角點，或重置目前的標註。', 409);
    }
    query($db, 'UPDATE ' . ANNOTATION_TABLE . ' SET name = ? WHERE filename = ?', [objectName($name), $row['filename']]);
}

function writeRequest(PDO $db): void
{
    if (strtok($_SERVER['CONTENT_TYPE'] ?? '', ';') !== 'application/json') {
        throw new HttpError('內容必須是 JSON。', 415);
    }
    $request = json_decode(file_get_contents('php://input'), true);
    if (!is_array($request) || !is_string($request['version'] ?? null)) {
        throw new HttpError('缺少有效的標註資料。', 400);
    }
    $filename = filename($request['filename'] ?? null);

    $db->beginTransaction();
    try {
        $row = findImage($db, $filename, true);
        $current = annotation($row);
        if ($current['valid'] || $current['version'] !== $request['version']) {
            $db->rollBack();
            staleResponse($current);

            return;
        }
        updateAnnotation($db, $row, $request);
        $updated = annotation(findImage($db, $filename));
        $db->commit();
        jsonResponse(['annotation' => $updated]);
    } catch (Throwable $error) {
        if ($db->inTransaction()) {
            $db->rollBack();
        }
        throw $error;
    }
}

header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

try {
    switch ($_SERVER['REQUEST_METHOD'] ?? 'GET') {
        case 'GET':
            readRequest(database());
            break;

        case 'POST':
            writeRequest(database());
            break;

        default:
            header('Allow: GET, POST');
            throw new HttpError('這個方法不受支援。', 405);
    }
} catch (HttpError $error) {
    jsonResponse(['error' => $error->getMessage()], $error->getCode());
} catch (Throwable $error) {
    error_log($error->getMessage());
    jsonResponse(['error' => '伺服器無法處理這次操作，請稍後再試。'], 500);
}
