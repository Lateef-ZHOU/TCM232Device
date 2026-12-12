export function temperaturePage(readout, send) {
    const snapshot = { state: { phase: "offline", reports: {} }, samples: [], lastLog: "" };
    const page = readout(new URL(".", import.meta.url), {
        "/": "index.html", "/app.js": "app.js", "/temperature.css": "temperature.css",
    }, "/temperature", () => snapshot, ({ type, parameter, value }) => {
        const isTemperature = parameter === "TCADJTEMP" || parameter === "FANSTARTTEMP";
        const canSet = type === "set" && (isTemperature ? Number.isFinite(value)
            : parameter === "TCSW" && (value === 0 || value === 1));
        const canSave = type === "save" && isTemperature && value === undefined;
        if (!canSet && !canSave) throw new Error("温控命令或数值无效");
        send({ type, parameter, value });
    });
    return {
        server: page.server,
        close: page.close,
        accept(message) {
            if (message.type === "sample") {
                snapshot.samples.push(message);
                if (snapshot.samples.length > 300) snapshot.samples.shift();
            } else if (message.type === "state") {
                snapshot.state = message;
            } else if (message.type === "log") {
                snapshot.lastLog = message.message;
            }
            page.publish(message);
        },
    };
}
