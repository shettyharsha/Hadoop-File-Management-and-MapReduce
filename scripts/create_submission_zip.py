import os
import zipfile

def make_submission_zip():
    base_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
    zip_path = os.path.join(base_dir, "Hadoop_File_Management_MapReduce_Submission.zip")
    
    # Files and folders to exclude
    exclude_patterns = [
        "__pycache__", ".pyc", ".git", ".DS_Store", "temp_uploads",
        "file_management.sh.original", "run_wordcount.sh.original",
        "Hadoop_File_Management_MapReduce_Submission.zip"
    ]
    
    print(f"Creating submission archive: {zip_path}")
    count = 0
    with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as zf:
        for root, dirs, files in os.walk(base_dir):
            # Prune unwanted directories
            dirs[:] = [d for d in dirs if not any(p in d for p in ["__pycache__", ".git", ".idea", ".vscode"])]
            for file in files:
                rel_path = os.path.relpath(os.path.join(root, file), base_dir)
                if any(p in rel_path for p in exclude_patterns):
                    continue
                zf.write(os.path.join(root, file), os.path.join("Hadoop_File_Management_MapReduce", rel_path))
                count += 1
                
    print(f"Archived {count} files successfully into {zip_path}")
    print(f"Zip file size: {os.path.getsize(zip_path)} bytes")

if __name__ == "__main__":
    make_submission_zip()
