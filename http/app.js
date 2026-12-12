import { clock, createTrend } from "./trend.js";

const byId = (id) => document.getElementById(id);
const fields = {
    SYSMODEL: "", SYSSN: "", TCADJTEMP: "°C", TCACTTEMP: "°C", FANSTARTTEMP: "°C", FANACTTEMP: "°C", FANSPEED: "rpm",
};
const statusText = { online: "已连接", offline: "未连接", connecting: "连接中", disconnecting: "断开中" };
const errors = ["外部错误", "过压", "过流", "过温", "温度传感器开路", "负载短路", "负载开路"];
const plots = [
    { plot: byId("temperature"), unit: "°C", minInterval: 1, series: [
        { field: "TCACTTEMP", label: "温控1", color: "#58daca" },
        { field: "FANACTTEMP", label: "风扇1", color: "#f3b77a" },
    ] },
    { plot: byId("current"), unit: "A", minInterval: 0.1, digits: 3,
        series: [{ field: "TCACTCUR", label: "输出电流", color: "#94ca77" }] },
    { plot: byId("voltage"), unit: "V", minInterval: 0.2, digits: 3,
        series: [{ field: "TCACTVOL", label: "输出电压", color: "#8ca9ff" }] },
].map(createTrend);
const history = [];
const buttons = document.querySelectorAll("button[data-parameter]");
let socket;

function display(value, unit) {
    if (value == null) return "—";
    if (Number.isFinite(value) && unit && unit !== "rpm") return `${value.toFixed(2)} ${unit}`;
    return unit ? `${value} ${unit}` : String(value);
}

function setLink(text, phase) {
    const label = byId("link");
    label.textContent = text;
    label.dataset.phase = phase;
    for (const button of buttons) button.disabled = phase !== "online";
}

function showState(state) {
    setLink(statusText[state.phase] ?? "状态未知", state.phase);
    const reports = state.reports;
    byId("port").textContent = state.port || "—";
    for (const [field, unit] of Object.entries(fields)) byId(field).textContent = display(reports[field], unit);
    for (const field of ["TCSW", "TCOE"]) {
        byId(field).textContent = reports[field] === 1 ? "开" : reports[field] === 0 ? "关" : "—";
    }
    const fault = reports.TCERRORSTATUS;
    byId("TCERRORSTATUS").textContent = fault == null ? "—" : errors.filter((_, bit) => !(fault & (1 << bit))).join("、") || "正常";
    byId("chart-current").textContent = display(reports.TCACTCUR, "A");
    byId("chart-voltage").textContent = display(reports.TCACTVOL, "V");
}

function redraw() {
    for (const plot of plots) plot(history);
}

function showLog(message) {
    const notice = byId("notice");
    notice.textContent = message;
    notice.hidden = !message;
}

function showTime() {
    const time = history.at(-1)?.time;
    byId("last").textContent = time ? clock.format(time) : "—";
}

for (const button of buttons) {
    button.addEventListener("click", () => {
        if (socket?.readyState !== WebSocket.OPEN) return;
        const { parameter, action = "set", input: inputId, value } = button.dataset;
        const command = { type: action, parameter };
        if (inputId) {
            const input = byId(inputId);
            if (!input.reportValidity()) return;
            command.value = input.valueAsNumber;
        } else if (action === "set") {
            command.value = Number(value);
        }
        socket.send(JSON.stringify(command));
        showLog(action === "save" ? "已提交保存请求" : "已提交设置请求");
    });
}

function connect() {
    const endpoint = new URL("/temperature", location.href);
    endpoint.protocol = location.protocol === "https:" ? "wss:" : "ws:";
    socket = new WebSocket(endpoint);
    socket.addEventListener("message", ({ data }) => {
        const message = JSON.parse(data);
        switch (message.type) {
        case "snapshot":
            history.splice(0, history.length, ...message.samples);
            byId("mode").hidden = !message.demo;
            showState(message.state);
            showTime();
            showLog(message.lastLog);
            redraw();
            break;
        case "state":
            showState(message);
            break;
        case "sample":
            history.push(message);
            if (history.length > 300) history.shift();
            showTime();
            redraw();
            break;
        case "log":
        case "error":
            showLog(message.message);
            break;
        }
    });
    socket.addEventListener("close", () => {
        setLink("服务已断开", "offline");
        setTimeout(connect, 1500);
    });
}

connect();
