(() => {
    const element = (tag, label) => {
        const node = document.createElement(tag);
        node.textContent = label;
        return node;
    };

    const showAgentHelp = (panel, plan, result) => {
        const name = 'lebensbaum/contao-system-info-bundle';
        plan.append(element('strong', 'Remote-Agent prüfen · ' + result.domain));
        const steps = document.createElement('ol');
        for (const step of [
            'Aktuelle Sicherung prüfen. Bei laufender Wartung zuerst den Auftragsstatus klären.',
            'Unter „Pakete“ nach „Contao System Info“ suchen. Nur bei diesem Paket „Aktualisieren“ wählen.',
            'Vor dem Bestätigen den Paketplan prüfen. Bei weiteren Paketen oder einem Versionszweig ohne passende Aktualisierung abbrechen.',
            'Nach erfolgreicher Installation hier erneut prüfen. Bleibt die Meldung bestehen, Agent-Version und Erreichbarkeit der Paketprüfung kontrollieren.'
        ]) steps.append(element('li', step));
        plan.append(element('code', name), steps);
        const actions = element('div', '');
        actions.className = 'dm-agent-actions';
        if (result.manager_url) {
            let url;
            try { url = new URL(result.manager_url); } catch { /* No usable link. */ }
            if (url && url.protocol === 'https:' && url.hostname === result.domain.toLowerCase()
                && !url.username && !url.password && !url.port && !url.search && url.hash === '#/packages') {
                const link = element('a', 'Pakete im Contao-Manager öffnen ↗');
                link.href = url.href;
                link.target = '_blank';
                link.rel = 'noopener noreferrer';
                actions.append(link);
            }
        }
        if (!actions.childElementCount) plan.append(element('p', 'Bitte den Contao-Manager dieser Installation manuell öffnen.'));
        const retry = element('button', 'Agent erneut prüfen');
        retry.type = 'button';
        retry.addEventListener('click', () => void run(panel, 'inspect'));
        actions.append(retry);
        plan.append(actions);
        plan.hidden = false;
    };

    const run = async (panel, mode, confirmation = {}, deadline = Date.now() + 15 * 60 * 1000) => {
        const button = panel.querySelector('[data-repair-check]');
        const status = panel.querySelector('[role=status]');
        const plan = panel.querySelector('[data-repair-plan]');
        const data = panel.dataset;
        if (button.disabled) return;
        button.disabled = true;
        panel.setAttribute('aria-busy', 'true');
        plan.hidden = true;
        plan.replaceChildren();
        data.state = 'busy';
        status.textContent = mode === 'apply' ? 'Sicherung wird erstellt …'
            : mode === 'status' ? 'Reparaturstatus wird abgefragt …' : 'Paketstand wird geprüft …';
        let pending = false;
        try {
            const response = await fetch(data.dmRepair, {
                method: 'POST', credentials: 'same-origin', redirect: 'error',
                body: new URLSearchParams({ REQUEST_TOKEN: data.requestToken, csrf: data.csrf, mode, ...confirmation }),
                headers: { Accept: 'application/json' }
            });
            const result = await response.json();
            if (!result.message || !result.state) throw new Error();
            status.textContent = result.message;
            data.state = result.state;
            if (response.ok && mode === 'inspect' && result.state === 'warning' && result.agent_help === true) {
                showAgentHelp(panel, plan, result);
            } else if (response.ok && result.state === 'preview') {
                const list = document.createElement('ul');
                result.differences.forEach(item => list.append(element('li', item)));
                const apply = element('button', 'Installation reparieren');
                apply.type = 'button';
                apply.className = 'dm-repair-apply';
                apply.addEventListener('click', () => {
                    if (window.confirm(result.domain + ' reparieren? Nach der Sicherung werden die Pakete aus composer.lock installiert und die Datenbank migriert.')) {
                        void run(panel, 'apply', { approval: result.approval, domain: result.domain });
                    }
                });
                plan.append(element('strong', result.domain), list,
                    element('p', 'Die Reparatur sichert Projekt und Datenbank, installiert die festgelegten Paketversionen und führt die Migration aus. Bei einem Fehler kann die Wartungsseite aktiv bleiben.'), apply);
                plan.hidden = false;
            } else if (['running', 'waiting'].includes(result.state)) {
                if (Date.now() < deadline) {
                    pending = true;
                    window.setTimeout(() => {
                        if (!panel.isConnected) return;
                        button.disabled = false;
                        void run(panel, 'status', {}, deadline);
                    }, 5000);
                } else {
                    status.textContent = 'Ergebnis noch offen. Bitte Wartungsseite und Auftrag prüfen. Es wird keine zweite Reparatur gestartet.';
                }
            } else if (result.state === 'success') {
                const reload = element('button', 'Ansicht neu laden');
                reload.type = 'button';
                reload.addEventListener('click', () => window.location.reload());
                plan.append(reload);
                plan.hidden = false;
            }
        } catch {
            status.textContent = 'Antwort fehlt. Bitte den Status erneut prüfen. Keine automatische Wiederholung der Reparatur.';
            data.state = 'error';
        } finally {
            panel.removeAttribute('aria-busy');
            button.disabled = pending;
        }
    };

    document.addEventListener('click', event => {
        const button = event.target.closest('[data-repair-check]');
        if (button) void run(button.closest('[data-dm-repair]'), 'inspect');
    });
})();
