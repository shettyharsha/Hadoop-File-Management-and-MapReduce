import urllib.request
import urllib.parse
import json
import os

BASE_URL = "http://127.0.0.1:5000"

def test_dashboard():
    print("==================================================")
    print(" Running Full Automated Dashboard Test Suite")
    print("==================================================")

    # 1 & 2: Homepage
    req = urllib.request.Request(f"{BASE_URL}/")
    with urllib.request.urlopen(req) as resp:
        assert resp.status == 200
        html = resp.read().decode("utf-8")
        assert "Hadoop File Management and MapReduce" in html
        print("[PASS] 1 & 2: Homepage loaded with 200 OK")

    # 3: Status API
    with urllib.request.urlopen(f"{BASE_URL}/api/status") as resp:
        assert resp.status == 200
        data = json.loads(resp.read().decode("utf-8"))
        assert data["hdfs_up"] is True
        print(f"[PASS] 3: HDFS Status: ONLINE, Daemons: {len(data['daemons'])}")

    # 4: Directory Creation
    mkdir_payload = json.dumps({"name": "test_web_dir", "parent": "/project_demo"}).encode("utf-8")
    req = urllib.request.Request(f"{BASE_URL}/api/mkdir", data=mkdir_payload, headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req) as resp:
        assert resp.status == 200
        res = json.loads(resp.read().decode("utf-8"))
        assert res["success"] is True
        print("[PASS] 4: Directory creation (/project_demo/test_web_dir)")

    # 5: File Listing
    with urllib.request.urlopen(f"{BASE_URL}/api/files?path=/project_demo") as resp:
        assert resp.status == 200
        res = json.loads(resp.read().decode("utf-8"))
        assert res["success"] is True
        names = [item["name"] for item in res["items"]]
        assert "test_web_dir" in names
        print(f"[PASS] 5: File listing (/project_demo items: {names})")

    # 6: Upload a test file
    boundary = "----WebKitFormBoundary7MA4YWxkTrZu0gW"
    body = (
        f"--{boundary}\r\n"
        f'Content-Disposition: form-data; name="target_dir"\r\n\r\n'
        f"/project_demo/test_web_dir\r\n"
        f"--{boundary}\r\n"
        f'Content-Disposition: form-data; name="file"; filename="web_test.txt"\r\n'
        f"Content-Type: text/plain\r\n\r\n"
        f"Hello from web dashboard upload test!\r\n"
        f"--{boundary}--\r\n"
    ).encode("utf-8")

    req = urllib.request.Request(
        f"{BASE_URL}/api/upload",
        data=body,
        headers={"Content-Type": f"multipart/form-data; boundary={boundary}"}
    )
    with urllib.request.urlopen(req) as resp:
        assert resp.status == 200
        res = json.loads(resp.read().decode("utf-8"))
        assert res["success"] is True
        print("[PASS] 6a: File upload (/project_demo/test_web_dir/web_test.txt)")

    # View file (Cat)
    with urllib.request.urlopen(f"{BASE_URL}/api/cat?path=/project_demo/test_web_dir/web_test.txt") as resp:
        assert resp.status == 200
        res = json.loads(resp.read().decode("utf-8"))
        assert res["success"] is True
        assert "Hello from web dashboard" in res["content"]
        print("[PASS] 6b: View file via hdfs dfs -cat")

    # Download file
    with urllib.request.urlopen(f"{BASE_URL}/api/download?path=/project_demo/test_web_dir/web_test.txt") as resp:
        assert resp.status == 200
        content = resp.read().decode("utf-8")
        assert "Hello from web dashboard" in content
        print("[PASS] 6c: Download file from HDFS")

    # 7: File deletion
    del_file = json.dumps({"path": "/project_demo/test_web_dir/web_test.txt", "is_dir": False}).encode("utf-8")
    req = urllib.request.Request(f"{BASE_URL}/api/delete", data=del_file, headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req) as resp:
        assert resp.status == 200
        res = json.loads(resp.read().decode("utf-8"))
        assert res["success"] is True
        print("[PASS] 7: File deletion verified")

    # 8: Directory deletion
    del_dir = json.dumps({"path": "/project_demo/test_web_dir", "is_dir": True}).encode("utf-8")
    req = urllib.request.Request(f"{BASE_URL}/api/delete", data=del_dir, headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req) as resp:
        assert resp.status == 200
        res = json.loads(resp.read().decode("utf-8"))
        assert res["success"] is True
        print("[PASS] 8: Directory deletion verified")

    # 9: MapReduce results API
    with urllib.request.urlopen(f"{BASE_URL}/api/mapreduce/results") as resp:
        assert resp.status == 200
        res = json.loads(resp.read().decode("utf-8"))
        assert res["success"] is True
        assert res["unique_words"] == 43
        assert res["total_words"] == 63
        print(f"[PASS] 9: MapReduce results verified ({res['unique_words']} unique words, {res['total_words']} total)")

    # 10: Security & Path Traversal rejection
    try:
        req = urllib.request.Request(f"{BASE_URL}/api/files?path=/etc/passwd")
        urllib.request.urlopen(req)
        assert False, "Should have failed path traversal"
    except urllib.error.HTTPError as e:
        assert e.code == 400
        print("[PASS] 10: Path traversal prevented (HTTP 400 on unauthorized path)")

    print("==================================================")
    print(" ALL 10 DASHBOARD TESTS PASSED SUCCESSFULLY!")
    print("==================================================")

if __name__ == "__main__":
    test_dashboard()
