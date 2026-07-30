<?php
class LandlordController {
    private $conn;
    private $landlord_id;

    public function __construct($db, $landlord_id) {
        $this->conn = $db;
        $this->landlord_id = $landlord_id;
    }

    public function handleRequest($action) {
        switch ($action) {
            case 'get_stats':
                $this->getStats();
                break;
            case 'get_properties':
                $this->getProperties();
                break;
            case 'add_property':
                $this->addProperty();
                break;
            default:
                echo json_encode(["status" => "error", "message" => "Invalid Landlord Action"]);
                break;
        }
    }

    private function getStats() {
        // Secure Prepared statement replacing manual concatenation
        $stmt = $this->conn->prepare("SELECT count(*) as count FROM properties WHERE landlord_id = ? AND status = 'active'");
        $stmt->execute([$this->landlord_id]);
        $props = $stmt->fetch()['count'] ?? 0;

        echo json_encode([
            "status" => "success",
            "stats" => [
                "properties" => $props,
                "tenants" => 0, // Placeholder
                "maintenance" => 0 // Placeholder
            ]
        ]);
    }

    private function getProperties() {
        $stmt = $this->conn->prepare("SELECT id, name, address, property_type, status, value_estimate FROM properties WHERE landlord_id = ? ORDER BY created_at DESC");
        $stmt->execute([$this->landlord_id]);
        
        echo json_encode([
            "status" => "success",
            "data" => $stmt->fetchAll()
        ]);
    }

    private function addProperty() {
        $name = $_POST['name'] ?? '';
        $type = $_POST['type'] ?? 'residential';
        $address = $_POST['address'] ?? '';
        
        if (empty($name) || empty($address)) {
            echo json_encode(["status" => "error", "message" => "Name and Address are required."]);
            return;
        }

        $stmt = $this->conn->prepare("INSERT INTO properties (landlord_id, name, property_type, address, status) VALUES (?, ?, ?, ?, 'active')");
        if ($stmt->execute([$this->landlord_id, $name, $type, $address])) {
            echo json_encode(["status" => "success", "message" => "Property added securely."]);
        } else {
            echo json_encode(["status" => "error", "message" => "Database insertion failed."]);
        }
    }
}
?>
