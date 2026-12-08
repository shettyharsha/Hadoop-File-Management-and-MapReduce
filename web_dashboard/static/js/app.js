const HDFS_ROOT = "/project_demo";
const INPUT_DIR = "/project_demo/mapreduce_input";
const OUTPUT_DIR = "/project_demo/mapreduce_output";

let currentPath = HDFS_ROOT;
let currentItems = [];
let rootItems = [];
let allWordResults = [];
let totalWordCount = 0;
let deleteTarget = null;
let mapReduceRunning = false;

const sectionTitles = {
    overview: "Overview",
    files: "HDFS File Manager",
    upload: "Upload Files",
    mapreduce: "MapReduce Jobs",
    history: "Job History",
    analytics: "Storage Analytics",
    system: "System Information"
};

document.addEventListener("DOMContentLoaded", () => {
    initNavigation();
    initControls();
    refreshDashboard();
});

function initNavigation() {
    document.querySelectorAll(".nav-item").forEach(item => {
        item.addEventListener("click", event => {
            event.preventDefault();
            navigateTo(item.dataset.section);
        });
    });

    document.querySelectorAll("[data-navigate]").forEach(item => {
        item.addEventListener("click", () => navigateTo(item.dataset.navigate));
    });

    window.addEventListener("hashchange", () => {
        const section = window.location.hash.slice(1);
        if (sectionTitles[section]) activateSection(section);
    });

    const section = window.location.hash.slice(1);
    if (sectionTitles[section]) activateSection(section);
}

function navigateTo(section) {
    if (!sectionTitles[section]) return;
    if (window.location.hash === `#${section}`) {
        activateSection(section);
    } else {
        window.location.hash = section;
    }
}

function activateSection(section) {
    document.querySelectorAll(".nav-item").forEach(item => {
        const active = item.dataset.section === section;
        item.classList.toggle("active", active);
        if (active) item.setAttribute("aria-current", "page");
        else item.removeAttribute("aria-current");
    });

    document.querySelectorAll(".dashboard-section").forEach(panel => {
        const active = panel.id === `section-${section}`;
        panel.classList.toggle("active", active);
        panel.hidden = !active;
    });

    document.getElementById("page-title").textContent = sectionTitles[section];
    document.getElementById("page-kicker").textContent = sectionTitles[section].toUpperCase();
    document.getElementById("sidebar").classList.remove("mobile-open");
    document.getElementById("btn-sidebar-toggle").setAttribute("aria-expanded", "false");

    if (section === "files") loadFiles(currentPath);
    if (section === "mapreduce") loadMapReduceResults();
    if (section === "analytics") loadAnalytics();
}

function initControls() {
    document.getElementById("btn-refresh-all").addEventListener("click", refreshDashboard);
    document.getElementById("btn-refresh-files").addEventListener("click", () => loadFiles(currentPath));
    document.getElementById("btn-refresh-analytics").addEventListener("click", loadAnalytics);
    document.getElementById("btn-parent-directory").addEventListener("click", goToParent);
    document.getElementById("btn-new-directory").addEventListener("click", () => {
        showModal("mkdir-modal");
        document.getElementById("mkdir-name").focus();
    });
    document.getElementById("btn-sidebar-toggle").addEventListener("click", toggleSidebar);
    document.getElementById("file-search").addEventListener("input", renderFiles);
    document.getElementById("file-filter").addEventListener("change", renderFiles);
    document.getElementById("word-filter").addEventListener("input", filterWordResults);
    document.getElementById("btn-run-mr").addEventListener("click", runMapReduce);
    document.getElementById("btn-confirm-mkdir").addEventListener("click", submitMkdir);
    document.getElementById("btn-confirm-delete").addEventListener("click", submitDelete);
    document.getElementById("btn-browse-files").addEventListener("click", event => {
        event.stopPropagation();
        document.getElementById("upload-input").click();
    });
    document.getElementById("upload-input").addEventListener("change", updateSelectedFile);
    document.getElementById("btn-clear-upload").addEventListener("click", clearSelectedFile);
    document.getElementById("btn-confirm-upload").addEventListener("click", submitUpload);

    document.getElementById("upload-dropzone").addEventListener("click", event => {
        if (event.target.closest("button")) return;
        document.getElementById("upload-input").click();
    });
    document.getElementById("upload-dropzone").addEventListener("keydown", event => {
        if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            document.getElementById("upload-input").click();
        }
    });
    ["dragenter", "dragover"].forEach(name => {
        document.getElementById("upload-dropzone").addEventListener(name, event => {
            event.preventDefault();
            event.currentTarget.classList.add("drag-over");
        });
    });
    ["dragleave", "drop"].forEach(name => {
        document.getElementById("upload-dropzone").addEventListener(name, event => {
            event.preventDefault();
            event.currentTarget.classList.remove("drag-over");
        });
    });
    document.getElementById("upload-dropzone").addEventListener("drop", event => {
        const files = event.dataTransfer && event.dataTransfer.files;
        if (!files || files.length === 0) return;
        const input = document.getElementById("upload-input");
        input.files = files;
        updateSelectedFile();
    });

    document.querySelectorAll("[data-close-modal]").forEach(button => {
        button.addEventListener("click", () => closeModal(button.closest(".modal-backdrop").id));
    });
    document.querySelectorAll(".modal-backdrop").forEach(backdrop => {
        backdrop.addEventListener("click", event => {
            if (event.target === backdrop) closeModal(backdrop.id);
        });
    });
    document.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            document.querySelectorAll(".modal-backdrop.active").forEach(modal => closeModal(modal.id));
            document.getElementById("sidebar").classList.remove("mobile-open");
            document.getElementById("btn-sidebar-toggle").setAttribute("aria-expanded", "false");
        }
    });
}

function toggleSidebar() {
    const sidebar = document.getElementById("sidebar");
    const open = sidebar.classList.toggle("mobile-open");
    document.getElementById("btn-sidebar-toggle").setAttribute("aria-expanded", String(open));
}

async function refreshDashboard() {
    const button = document.getElementById("btn-refresh-all");
    const previousPath = currentPath;
    button.disabled = true;
    try {
        await Promise.all([loadSystemStatus(), loadFiles(HDFS_ROOT), loadMapReduceResults()]);
        if (previousPath !== HDFS_ROOT) {
            await loadFiles(previousPath);
        }
    } finally {
        button.disabled = false;
    }
}

async function requestJson(url, options) {
    const response = await fetch(url, options);
    let data;
    try {
        data = await response.json();
    } catch (error) {
        throw new Error(`The server returned an invalid response (HTTP ${response.status}).`);
    }
    if (!response.ok && !data.error) throw new Error(`Request failed (HTTP ${response.status}).`);
    return data;
}

async function loadSystemStatus() {
    try {
        const data = await requestJson("/api/status");
        const hdfsUp = data.hdfs_up === true;
        const versionKnown = data.hadoop_version && data.hadoop_version !== "Unknown";
        const daemons = Array.isArray(data.daemons) ? data.daemons : [];
        const dataNodes = daemons.filter(daemon => daemon.name === "DataNode");
        const nameNodes = daemons.filter(daemon => daemon.name === "NameNode");

        setStatusDot("sidebar-status-dot", hdfsUp);
        setStatusDot("header-status-dot", hdfsUp);
        setStatusText("hdfs-status-badge", hdfsUp ? "HDFS cluster active" : "HDFS unavailable");
        setStatusText("header-cluster-status", hdfsUp ? "HDFS connected" : "HDFS unavailable");
        setStatusText("sidebar-status-detail", hdfsUp ? "Cluster probe succeeded" : data.error || "HDFS probe failed");
        setStatusText("card-hdfs-status", hdfsUp ? "Online" : "Offline");
        setStatusText("card-hdfs-desc", hdfsUp ? "HDFS root probe succeeded" : data.error || "HDFS is not responding");
        setStatusText("overview-hdfs-value", hdfsUp ? "Online" : "Unavailable");
        setStatusText("overview-hadoop-value", versionKnown ? data.hadoop_version : "Unavailable");
        setStatusText("overview-daemon-value", `${daemons.length} detected`);
        setStatusText("info-hadoop-install", versionKnown ? "Detected" : "Unavailable");
        setStatusText("info-hadoop-ver", data.hadoop_version || "Unavailable");
        setStatusText("info-hdfs-status", hdfsUp ? "Online" : data.error || "Unavailable");
        setStatusText("info-namenode", nameNodes.length ? `${nameNodes.length} detected` : "Not detected");
        setStatusText("info-datanodes", dataNodes.length ? `${dataNodes.length} detected` : "Not detected");
        setStatusText("info-java-ver", data.java_version || "Unavailable");
        setStatusText("info-daemon-count", `${daemons.length} detected`);
        setStatusIndicator("overview-status-indicator", hdfsUp ? "Cluster reachable" : "Cluster unavailable", hdfsUp);
        setStatusIndicator("system-status-badge", hdfsUp ? "HDFS reachable" : "HDFS unavailable", hdfsUp);
        renderDaemons(daemons);
    } catch (error) {
        ["sidebar-status-detail", "card-hdfs-desc", "overview-hadoop-value", "info-hadoop-install", "info-hadoop-ver", "info-hdfs-status", "info-namenode", "info-datanodes", "info-java-ver", "info-daemon-count"].forEach(id => setStatusText(id, "Unavailable"));
        setStatusText("hdfs-status-badge", "Status unavailable");
        setStatusText("header-cluster-status", "Status unavailable");
        setStatusText("card-hdfs-status", "Unknown");
        setStatusText("overview-hdfs-value", "Unavailable");
        setStatusText("overview-daemon-value", "Unavailable");
        setStatusIndicator("overview-status-indicator", "Status unavailable", false);
        setStatusIndicator("system-status-badge", "Status unavailable", false);
        setStatusDot("sidebar-status-dot", false);
        setStatusDot("header-status-dot", false);
        renderDaemons([]);
        console.error("Could not load Hadoop system status:", error);
    }
}

function setStatusText(id, value) {
    const element = document.getElementById(id);
    if (element) element.textContent = value;
}

function setStatusDot(id, online) {
    const element = document.getElementById(id);
    if (element) element.className = `status-dot ${online ? "online" : "offline"}`;
}

function setStatusIndicator(id, text, online) {
    const element = document.getElementById(id);
    if (!element) return;
    element.textContent = text;
    element.classList.toggle("online", online);
    element.classList.toggle("offline", !online);
}

function renderDaemons(daemons) {
    const container = document.getElementById("daemons-list");
    container.replaceChildren();
    if (!daemons.length) {
        const empty = document.createElement("span");
        empty.className = "empty-state";
        empty.textContent = "No active Hadoop daemons were detected.";
        container.appendChild(empty);
        return;
    }
    daemons.forEach(daemon => {
        const tag = document.createElement("span");
        tag.className = "daemon-tag";
        tag.append(document.createTextNode(daemon.name || "Unknown daemon"));
        if (daemon.pid) {
            const pid = document.createElement("strong");
            pid.textContent = `PID ${daemon.pid}`;
            tag.appendChild(pid);
        }
        container.appendChild(tag);
    });
}

async function loadFiles(path = HDFS_ROOT) {
    currentPath = path;
    setStatusText("current-hdfs-path", currentPath);
    setStatusText("upload-dest-display", currentPath);
    setStatusText("mkdir-parent-display", currentPath);
    const tbody = document.getElementById("files-tbody");
    tbody.replaceChildren(makeMessageRow(6, "Loading directory contents…"));

    try {
        const data = await requestJson(`/api/files?path=${encodeURIComponent(path)}`);
        if (!data.success) throw new Error(data.error || "Unable to list this directory.");
        currentItems = Array.isArray(data.items) ? data.items : [];
        if (path === HDFS_ROOT) {
            rootItems = currentItems.slice();
            updateOverviewFiles(rootItems);
            updateRootAnalytics(rootItems);
        }
        renderFiles();
    } catch (error) {
        tbody.replaceChildren(makeMessageRow(6, error.message, true));
        if (path === HDFS_ROOT) {
            rootItems = [];
            setStatusText("card-file-count", "Unavailable");
            setStatusText("card-storage-used", "Unavailable");
            setStatusText("analytics-file-count", "Unavailable");
            setStatusText("analytics-storage", "Unavailable");
            setStatusText("analytics-directory-count", "Unavailable");
            document.getElementById("recent-files-tbody").replaceChildren(makeMessageRow(3, "HDFS listing is unavailable.", true));
            renderFileTypeChart(null);
        }
        showToast(`Could not load HDFS directory: ${error.message}`, "error");
    }
}

function makeMessageRow(columns, message, isError = false) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = columns;
    cell.className = `empty-cell${isError ? " error-text" : ""}`;
    cell.textContent = message;
    row.appendChild(cell);
    return row;
}

function updateOverviewFiles(items) {
    const files = items.filter(item => !item.is_dir);
    const size = files.reduce((total, item) => total + (Number(item.size) || 0), 0);
    setStatusText("card-file-count", String(files.length));
    setStatusText("card-storage-used", formatBytes(size));
    const recent = files.slice().sort((a, b) => String(b.modified || "").localeCompare(String(a.modified || ""))).slice(0, 5);
    const tbody = document.getElementById("recent-files-tbody");
    tbody.replaceChildren();
    if (!recent.length) {
        tbody.appendChild(makeMessageRow(3, "No files or directories are listed in /project_demo."));
        return;
    }
    recent.forEach(item => {
        const row = document.createElement("tr");
        const name = document.createElement("td");
        name.className = "file-name-cell";
        name.appendChild(makeFileGlyph(item.is_dir));
        const label = document.createElement("span");
        label.textContent = item.name;
        name.appendChild(label);
        const sizeCell = document.createElement("td");
        sizeCell.textContent = item.is_dir ? "Directory" : formatBytes(item.size);
        const modified = document.createElement("td");
        modified.textContent = item.modified || "Unavailable";
        row.append(name, sizeCell, modified);
        tbody.appendChild(row);
    });
}

function renderFiles() {
    const tbody = document.getElementById("files-tbody");
    const search = document.getElementById("file-search").value.trim().toLowerCase();
    const filter = document.getElementById("file-filter").value;
    const visibleItems = currentItems.filter(item => {
        const matchesSearch = `${item.name} ${item.path}`.toLowerCase().includes(search);
        let matchesType = true;
        if (filter === "files") matchesType = !item.is_dir;
        else if (filter === "directories") matchesType = item.is_dir;
        else if (filter.startsWith("extension:")) matchesType = !item.is_dir && getFileType(item.name) === filter.slice(10);
        return matchesSearch && matchesType;
    });

    tbody.replaceChildren();
    if (currentPath !== HDFS_ROOT) {
        const row = document.createElement("tr");
        const cell = document.createElement("td");
        cell.colSpan = 6;
        const button = document.createElement("button");
        button.type = "button";
        button.className = "btn-mini";
        button.textContent = "← Parent directory";
        button.addEventListener("click", goToParent);
        cell.appendChild(button);
        row.appendChild(cell);
        tbody.appendChild(row);
    }
    if (!visibleItems.length) {
        tbody.appendChild(makeMessageRow(6, currentItems.length ? "No items match the selected search or filter." : "This HDFS directory is empty."));
    } else {
        visibleItems.forEach(item => tbody.appendChild(createFileRow(item)));
    }
    setStatusText("file-list-summary", `${visibleItems.length} of ${currentItems.length} item${currentItems.length === 1 ? "" : "s"} · ${currentPath}`);
    updateFileTypeOptions(currentItems);
}

function updateFileTypeOptions(items) {
    const select = document.getElementById("file-filter");
    const selected = select.value;
    const types = [...new Set(items.filter(item => !item.is_dir).map(item => getFileType(item.name)).filter(type => type !== "Other"))].sort();
    const dynamicValues = new Set([...select.options].map(option => option.value).filter(value => value.startsWith("extension:")));
    types.forEach(type => {
        const value = `extension:${type}`;
        if (dynamicValues.has(value)) return;
        const option = document.createElement("option");
        option.value = value;
        option.textContent = `${type} files`;
        select.appendChild(option);
    });
    [...select.options].forEach(option => {
        if (option.value.startsWith("extension:") && !types.includes(option.value.slice(10))) option.remove();
    });
    if ([...select.options].some(option => option.value === selected)) select.value = selected;
    else select.value = "all";
}

function createFileRow(item) {
    const row = document.createElement("tr");
    const nameCell = document.createElement("td");
    nameCell.className = "file-name-cell";
    nameCell.appendChild(makeFileGlyph(item.is_dir));
    const nameButton = document.createElement("button");
    nameButton.type = "button";
    nameButton.className = "text-button";
    nameButton.textContent = item.name;
    nameButton.addEventListener("click", () => item.is_dir ? loadFiles(item.path) : viewFileContent(item.path));
    const nameWrap = document.createElement("span");
    nameWrap.appendChild(nameButton);
    const path = document.createElement("small");
    path.className = "file-subname";
    path.textContent = item.path;
    nameWrap.appendChild(path);
    nameCell.appendChild(nameWrap);

    const typeCell = document.createElement("td");
    typeCell.textContent = item.is_dir ? "Directory" : getFileType(item.name);
    const sizeCell = document.createElement("td");
    sizeCell.textContent = item.is_dir ? "—" : formatBytes(item.size);
    const ownerCell = document.createElement("td");
    ownerCell.textContent = item.owner || "—";
    const modifiedCell = document.createElement("td");
    modifiedCell.textContent = item.modified || "—";
    const actionsCell = document.createElement("td");
    const actions = document.createElement("div");
    actions.className = "row-actions";

    if (item.is_dir) {
        const open = makeActionButton("Open", "Open directory", () => loadFiles(item.path));
        actions.appendChild(open);
    } else {
        actions.appendChild(makeActionButton("View", "View file content", () => viewFileContent(item.path)));
        const download = document.createElement("a");
        download.className = "btn-mini";
        download.href = `/api/download?path=${encodeURIComponent(item.path)}`;
        download.textContent = "Download";
        download.title = "Download file";
        actions.appendChild(download);
    }
    actions.appendChild(makeActionButton("Delete", "Delete item from HDFS", () => confirmDelete(item), true));
    actionsCell.appendChild(actions);
    actionsCell.className = "actions-heading";
    row.append(nameCell, typeCell, sizeCell, ownerCell, modifiedCell, actionsCell);
    return row;
}

function makeActionButton(label, title, action, isDelete = false) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `btn-mini${isDelete ? " delete-action" : ""}`;
    button.textContent = label;
    button.title = title;
    button.addEventListener("click", action);
    return button;
}

function makeFileGlyph(isDirectory) {
    const glyph = document.createElement("span");
    glyph.className = `file-glyph${isDirectory ? " directory" : ""}`;
    glyph.setAttribute("aria-hidden", "true");
    glyph.textContent = isDirectory ? "▰" : "▤";
    return glyph;
}

function goToParent() {
    if (currentPath === HDFS_ROOT) return;
    const parent = currentPath.slice(0, currentPath.lastIndexOf("/")) || HDFS_ROOT;
    loadFiles(parent.startsWith(HDFS_ROOT) ? parent : HDFS_ROOT);
}

async function submitMkdir() {
    const input = document.getElementById("mkdir-name");
    const name = input.value.trim();
    if (!name) {
        showToast("Enter a directory name.", "error");
        input.focus();
        return;
    }
    const button = document.getElementById("btn-confirm-mkdir");
    button.disabled = true;
    try {
        const data = await requestJson("/api/mkdir", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name, parent: currentPath })
        });
        if (!data.success) throw new Error(data.error || "Directory creation failed.");
        closeModal("mkdir-modal");
        input.value = "";
        showToast(data.message, "success");
        await loadFiles(currentPath);
    } catch (error) {
        showToast(error.message, "error");
    } finally {
        button.disabled = false;
    }
}

function updateSelectedFile() {
    const input = document.getElementById("upload-input");
    const file = input.files && input.files[0];
    const selected = document.getElementById("selected-file");
    const button = document.getElementById("btn-confirm-upload");
    const feedback = document.getElementById("upload-feedback");
    feedback.textContent = "";
    feedback.className = "form-feedback";
    if (!file) {
        selected.hidden = true;
        button.disabled = true;
        return;
    }
    selected.hidden = false;
    setStatusText("selected-file-name", file.name);
    setStatusText("selected-file-size", formatBytes(file.size));
    button.disabled = false;
}

function clearSelectedFile() {
    document.getElementById("upload-input").value = "";
    updateSelectedFile();
}

function submitUpload() {
    const input = document.getElementById("upload-input");
    const file = input.files && input.files[0];
    if (!file) {
        showToast("Choose a file before uploading.", "error");
        return;
    }
    const button = document.getElementById("btn-confirm-upload");
    const progressWrap = document.getElementById("upload-progress-wrap");
    const feedback = document.getElementById("upload-feedback");
    button.disabled = true;
    progressWrap.hidden = false;
    feedback.textContent = "Sending file to HDFS…";
    feedback.className = "form-feedback";
    setStatusText("upload-status-text", "Uploading…");
    setStatusText("upload-progress-value", "0%");
    document.getElementById("upload-progress-bar").style.width = "0%";

    const formData = new FormData();
    formData.append("file", file);
    formData.append("target_dir", currentPath);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/upload");
    xhr.upload.addEventListener("progress", event => {
        if (!event.lengthComputable) return;
        const percent = Math.round((event.loaded / event.total) * 100);
        setStatusText("upload-progress-value", `${percent}%`);
        document.getElementById("upload-progress-bar").style.width = `${percent}%`;
    });
    xhr.addEventListener("load", async () => {
        let data;
        try {
            data = JSON.parse(xhr.responseText);
        } catch (error) {
            finishUpload(false, `Upload service returned an invalid response (HTTP ${xhr.status}).`);
            return;
        }
        if (xhr.status < 200 || xhr.status >= 300 || !data.success) {
            finishUpload(false, data.error || `Upload failed (HTTP ${xhr.status}).`);
            return;
        }
        finishUpload(true, data.message || "File uploaded successfully.");
        showToast(data.message || "File uploaded successfully.", "success");
        await loadFiles(currentPath);
        if (currentPath === HDFS_ROOT) await loadAnalytics();
    });
    xhr.addEventListener("error", () => finishUpload(false, "Network error while uploading the file."));
    xhr.addEventListener("abort", () => finishUpload(false, "Upload was cancelled."));
    xhr.send(formData);
}

function finishUpload(success, message) {
    const button = document.getElementById("btn-confirm-upload");
    button.disabled = false;
    setStatusText("upload-status-text", success ? "Upload complete" : "Upload failed");
    setStatusText("upload-progress-value", success ? "100%" : "—");
    if (success) document.getElementById("upload-progress-bar").style.width = "100%";
    const feedback = document.getElementById("upload-feedback");
    feedback.textContent = message;
    feedback.className = `form-feedback ${success ? "success" : "error"}`;
    if (!success) showToast(message, "error");
}

async function viewFileContent(filePath) {
    setStatusText("view-file-title", filePath);
    setStatusText("view-file-content", "Loading content from HDFS…");
    showModal("view-modal");
    try {
        const data = await requestJson(`/api/cat?path=${encodeURIComponent(filePath)}`);
        if (!data.success) throw new Error(data.error || "Unable to read the file.");
        setStatusText("view-file-content", data.content || "(File is empty)");
    } catch (error) {
        setStatusText("view-file-content", `Could not read file: ${error.message}`);
    }
}

function confirmDelete(item) {
    deleteTarget = { path: item.path, is_dir: item.is_dir };
    setStatusText("delete-target-path", item.path);
    showModal("delete-modal");
}

async function submitDelete() {
    if (!deleteTarget) return;
    const button = document.getElementById("btn-confirm-delete");
    button.disabled = true;
    try {
        const data = await requestJson("/api/delete", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(deleteTarget)
        });
        if (!data.success) throw new Error(data.error || "Deletion failed.");
        closeModal("delete-modal");
        showToast(data.message, "success");
        deleteTarget = null;
        await loadFiles(currentPath);
        if (currentPath === HDFS_ROOT) await loadAnalytics();
    } catch (error) {
        showToast(error.message, "error");
    } finally {
        button.disabled = false;
    }
}

async function runMapReduce() {
    if (mapReduceRunning) return;
    mapReduceRunning = true;
    const button = document.getElementById("btn-run-mr");
    button.disabled = true;
    setStatusText("mr-status-chip", "Running");
    document.getElementById("mr-status-chip").className = "status-chip running";
    document.getElementById("mr-status-box").className = "execution-status status-running";
    setStatusText("mr-status-icon", "…");
    setStatusText("mr-title", "WordCount job is running");
    setStatusText("mr-desc", "Compiling the Java job and submitting it to the configured Hadoop cluster. This may take a few minutes.");
    document.getElementById("mr-output").hidden = true;
    try {
        const data = await requestJson("/api/mapreduce/run", { method: "POST" });
        const output = [data.stdout, data.stderr, data.error].filter(Boolean).join("\n\n").trim();
        const outputElement = document.getElementById("mr-output");
        outputElement.textContent = output || (data.success ? "Execution completed with no additional output." : "The job failed without diagnostic output.");
        outputElement.hidden = !output;
        if (data.success) {
            document.getElementById("mr-status-box").className = "execution-status status-success";
            setStatusText("mr-status-chip", "Succeeded");
            document.getElementById("mr-status-chip").className = "status-chip success";
            setStatusText("mr-status-icon", "✓");
            setStatusText("mr-title", "WordCount completed successfully");
            setStatusText("mr-desc", "The backend reported a successful execution. Results below are reloaded from the actual output file.");
            showToast("WordCount job completed successfully.", "success");
            await loadMapReduceResults();
        } else {
            document.getElementById("mr-status-box").className = "execution-status status-error";
            setStatusText("mr-status-chip", "Failed");
            document.getElementById("mr-status-chip").className = "status-chip error";
            setStatusText("mr-status-icon", "!");
            setStatusText("mr-title", "WordCount execution failed");
            setStatusText("mr-desc", data.error || data.stderr || "The backend returned a failed execution status.");
            showToast("WordCount job failed. Review the execution output.", "error");
        }
    } catch (error) {
        document.getElementById("mr-status-box").className = "execution-status status-error";
        setStatusText("mr-status-chip", "Error");
        document.getElementById("mr-status-chip").className = "status-chip error";
        setStatusText("mr-status-icon", "!");
        setStatusText("mr-title", "Could not execute WordCount");
        setStatusText("mr-desc", error.message);
        showToast(error.message, "error");
    } finally {
        mapReduceRunning = false;
        button.disabled = false;
    }
}

async function loadMapReduceResults() {
    const tbody = document.getElementById("results-tbody");
    tbody.replaceChildren(makeMessageRow(4, "Loading actual MapReduce results…"));
    try {
        const data = await requestJson("/api/mapreduce/results");
        if (!data.success) throw new Error(data.error || "No output is available.");
        allWordResults = Array.isArray(data.items) ? data.items : [];
        totalWordCount = Number(data.total_words) || 0;
        setStatusText("results-summary", `${data.unique_words} unique words · ${totalWordCount} total words · read from output/wordcount_result.txt`);
        renderWordResults();
    } catch (error) {
        allWordResults = [];
        totalWordCount = 0;
        tbody.replaceChildren(makeMessageRow(4, error.message, true));
        setStatusText("results-summary", "No current result file is available.");
    }
}

function renderWordResults() {
    const tbody = document.getElementById("results-tbody");
    const query = document.getElementById("word-filter").value.trim().toLowerCase();
    const results = allWordResults.filter(item => String(item.word).toLowerCase().includes(query));
    tbody.replaceChildren();
    if (!results.length) {
        tbody.appendChild(makeMessageRow(4, allWordResults.length ? "No words match this filter." : "No word-count results are available."));
        return;
    }
    results.forEach((item, index) => {
        const row = document.createElement("tr");
        const rank = document.createElement("td");
        rank.textContent = String(index + 1);
        const word = document.createElement("td");
        word.className = "file-name-cell";
        word.textContent = item.word;
        const count = document.createElement("td");
        const badge = document.createElement("span");
        badge.className = "count-badge";
        badge.textContent = String(item.count);
        count.appendChild(badge);
        const percent = totalWordCount > 0 ? (Number(item.count) / totalWordCount) * 100 : 0;
        const share = document.createElement("td");
        const wrapper = document.createElement("div");
        wrapper.className = "percentage-cell";
        const track = document.createElement("span");
        track.className = "percentage-track";
        const fill = document.createElement("span");
        fill.style.width = `${Math.max(0, Math.min(100, percent))}%`;
        track.appendChild(fill);
        const label = document.createElement("span");
        label.textContent = `${percent.toFixed(1)}%`;
        wrapper.append(track, label);
        share.appendChild(wrapper);
        row.append(rank, word, count, share);
        tbody.appendChild(row);
    });
}

function filterWordResults() {
    renderWordResults();
}

async function loadAnalytics() {
    setStatusText("input-dir-stat", "Loading…");
    setStatusText("output-dir-stat", "Loading…");
    try {
        const rootData = await requestJson(`/api/files?path=${encodeURIComponent(HDFS_ROOT)}`);
        if (!rootData.success) throw new Error(rootData.error || "Unable to read namespace root.");
        rootItems = Array.isArray(rootData.items) ? rootData.items : [];
        updateRootAnalytics(rootItems);
        updateOverviewFiles(rootItems);
        const [input, output] = await Promise.all([getDirectorySummary(INPUT_DIR), getDirectorySummary(OUTPUT_DIR)]);
        setStatusText("input-dir-stat", input);
        setStatusText("output-dir-stat", output);
    } catch (error) {
        setStatusText("analytics-file-count", "Unavailable");
        setStatusText("analytics-storage", "Unavailable");
        setStatusText("analytics-directory-count", "Unavailable");
        setStatusText("input-dir-stat", "Unavailable");
        setStatusText("output-dir-stat", "Unavailable");
        renderFileTypeChart(null);
        showToast(`Could not load storage analytics: ${error.message}`, "error");
    }
}

async function getDirectorySummary(path) {
    try {
        const data = await requestJson(`/api/files?path=${encodeURIComponent(path)}`);
        if (!data.success) return "Unavailable";
        const items = Array.isArray(data.items) ? data.items : [];
        const files = items.filter(item => !item.is_dir);
        const bytes = files.reduce((total, item) => total + (Number(item.size) || 0), 0);
        return `${files.length} file${files.length === 1 ? "" : "s"} · ${formatBytes(bytes)}`;
    } catch (error) {
        return "Unavailable";
    }
}

function updateRootAnalytics(items) {
    const files = items.filter(item => !item.is_dir);
    const directories = items.filter(item => item.is_dir);
    const bytes = files.reduce((total, item) => total + (Number(item.size) || 0), 0);
    setStatusText("analytics-file-count", String(files.length));
    setStatusText("analytics-storage", formatBytes(bytes));
    setStatusText("analytics-directory-count", String(directories.length));
    renderFileTypeChart(files);
}

function renderFileTypeChart(files) {
    const chart = document.getElementById("file-type-chart");
    chart.replaceChildren();
    if (!files) {
        const message = document.createElement("p");
        message.className = "empty-state";
        message.textContent = "File type data is unavailable.";
        chart.appendChild(message);
        return;
    }
    if (!files.length) {
        const message = document.createElement("p");
        message.className = "empty-state";
        message.textContent = "No files are listed in the namespace root.";
        chart.appendChild(message);
        return;
    }
    const counts = new Map();
    files.forEach(file => {
        const type = getFileType(file.name);
        counts.set(type, (counts.get(type) || 0) + 1);
    });
    const max = Math.max(...counts.values());
    [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).forEach(([type, count]) => {
        const row = document.createElement("div");
        row.className = "bar-row";
        const label = document.createElement("span");
        label.className = "bar-label";
        label.textContent = type;
        const track = document.createElement("span");
        track.className = "bar-track";
        const fill = document.createElement("span");
        fill.className = "bar-fill";
        fill.style.width = `${(count / max) * 100}%`;
        track.appendChild(fill);
        const value = document.createElement("span");
        value.className = "bar-value";
        value.textContent = String(count);
        row.append(label, track, value);
        chart.appendChild(row);
    });
}

function getFileType(name) {
    const extension = String(name).split(".").pop();
    if (!extension || extension === name || !/^[a-zA-Z0-9]{1,10}$/.test(extension)) return "Other";
    return `.${extension.toLowerCase()}`;
}

function formatBytes(bytes) {
    const value = Number(bytes);
    if (!Number.isFinite(value) || value < 0) return "Unavailable";
    if (value === 0) return "0 B";
    const units = ["B", "KB", "MB", "GB", "TB"];
    const index = Math.min(Math.floor(Math.log(value) / Math.log(1024)), units.length - 1);
    return `${(value / Math.pow(1024, index)).toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
}

function showModal(id) {
    const modal = document.getElementById(id);
    if (modal) modal.classList.add("active");
    if (id === "mkdir-modal") setStatusText("mkdir-parent-display", currentPath);
}

function closeModal(id) {
    const modal = document.getElementById(id);
    if (modal) modal.classList.remove("active");
}

function showToast(message, type = "info") {
    const container = document.getElementById("toast-container");
    const toast = document.createElement("div");
    toast.className = `toast toast-${type}`;
    toast.setAttribute("role", type === "error" ? "alert" : "status");
    toast.textContent = message;
    container.appendChild(toast);
    window.setTimeout(() => {
        toast.remove();
    }, 4200);
}
