<?php
// ============================================================
// CORS + JSON Headers — ApexAsset v2
// ============================================================
$allowed_origins = [
    'http://localhost',
    'http://localhost:80',
    'http://127.0.0.1',
    'http://localhost/property-management'
];

$origin = $_SERVER['HTTP_ORIGIN'] ?? '';

// For local XAMPP development, allow all localhost origins
if (strpos($origin, 'localhost') !== false || strpos($origin, '127.0.0.1') !== false || empty($origin)) {
    header('Access-Control-Allow-Origin: ' . (empty($origin) ? '*' : $origin));
} else {
    header('Access-Control-Allow-Origin: http://localhost');
}

header('Access-Control-Allow-Credentials: true');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With');

// Handle preflight
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}
