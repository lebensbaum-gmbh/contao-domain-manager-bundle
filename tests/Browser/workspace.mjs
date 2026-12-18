import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const browser = await chromium.launch({ headless: true });
const failures = [];
try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
    page.on('pageerror', error => failures.push(error.message));
    await page.goto(pathToFileURL(resolve('build/browser/free.html')).href);
    assert.equal(await page.locator('[data-repair-check]').count(), 0);
    const appearance = page.locator('button[data-dm-appearance]');
    assert.equal(await appearance.innerText(), 'Dunkle Ansicht');
    await appearance.focus();
    await page.keyboard.press('Space');
    assert.equal(await appearance.innerText(), 'Helle Ansicht');
    assert.equal(await page.locator('body').getAttribute('data-dm-appearance'), 'dark');
    await page.reload();
    assert.equal(await appearance.innerText(), 'Helle Ansicht');
    await appearance.click();
    assert.equal(await appearance.innerText(), 'Dunkle Ansicht');
    assert.equal(await page.locator('[data-dm-update-row]').count(), 80);
    assert.equal(await page.locator('.dm-workspace-group:visible').count(), 10);
    assert.equal(await page.locator('.dm-workspace-group[open]').count(), 0);
    assert.equal(await page.locator('form[action^="/pro/"]').count(), 0);
    assert.equal(await page.locator('[data-dm-update-filter="all"]').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('[data-dm-update-filter="attention"]').getAttribute('aria-pressed'), 'false');
    assert.match(await page.locator('.dm-updates-pro-teaser').innerText(), /Update-Management in der Pro-Version/);
    assert.equal(await page.locator('.dm-update-state.is-locked').evaluateAll(states => states.every(state => state.textContent.trim() === 'Pro-Funktion')), true);
    // Pro actions are aria-disabled; their pointer interaction still opens help.
    await page.locator('[data-dm-pro-hint]').first().click({ force: true });
    assert.equal(await page.locator('[data-dm-pro-hint-panel]').isVisible(), true);
    assert.equal(await page.locator('[data-dm-pro-hint-panel] a').getAttribute('href'), 'https://maintend.de/');
    await page.locator('[data-dm-pro-hint-close]').click();
    await page.locator('[data-dm-update-search]').fill('kunde-55');
    assert.equal(await page.locator('.dm-workspace-group:visible').count(), 1);
    assert.equal(await page.locator('.dm-workspace-group:visible').getAttribute('open'), '');
    await page.screenshot({ path: 'build/browser/free-search.png', fullPage: true });

    await page.goto(pathToFileURL(resolve('build/browser/pro-readonly.html')).href);
    assert.equal(await page.locator('[data-repair-check]').count(), 0);
    assert.equal(await page.locator('form[action^="/pro/"]').count(), 0);
    assert.equal(await page.locator('[data-dm-update-filter="all"]').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('[data-dm-update-filter="attention"]').getAttribute('aria-pressed'), 'false');
    assert.match(await page.locator('.dm-updates-pro-teaser').innerText(), /Nur Lesezugriff/);
    assert.doesNotMatch(await page.locator('.dm-updates-pro-teaser').innerText(), /Pro-Version/);
    assert.equal(await page.locator('.dm-update-state.is-locked').evaluateAll(states => states.every(state => state.textContent.trim() === 'Keine Bedienrechte')), true);
    assert.equal(await page.locator('.dm-update-actions .is-pro-locked span').evaluateAll(badges => badges.every(badge => badge.textContent === 'Gesperrt')), true);
    await page.locator('[data-dm-pro-hint]').first().focus();
    await page.keyboard.press('Enter');
    assert.match(await page.locator('[data-dm-pro-hint-panel]').innerText(), /Bedienrechte/);
    assert.equal(await page.locator('[data-dm-pro-hint-panel] a').count(), 0);

    await page.goto(pathToFileURL(resolve('build/browser/pro.html')).href);
    assert.equal(await page.locator('[data-repair-check]').count(), 15);
    assert.equal(await page.locator('[data-dm-update-filter="attention"]').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('[data-dm-update-row]:visible').count(), 10);
    const olderCheck = page.locator('[data-dm-update-row][data-installation-id="55"]');
    assert.equal(await olderCheck.isVisible(), true);
    assert.match(await olderCheck.locator('.dm-update-state').innerText(), /Wartungsrückstand/);
    assert.equal(await olderCheck.locator('[data-dm-action="update-install"]').count(), 0);
    assert.equal(await page.locator('[data-dm-check-failure-count]').innerText(), '1');
    assert.equal(await page.locator('[data-dm-install-failure-count]').innerText(), '1');
    await page.locator('[data-dm-select-visible]').check();
    const selected = await page.locator('[data-dm-selected-count]').innerText();
    assert.equal(selected, '10');
    await page.locator('[data-dm-update-filter="all"]').click();
    assert.equal(await page.locator("[data-repair-check]").count(), 80);
    assert.equal(await page.locator('.dm-workspace-group:visible').count(), 10);
    assert.equal(await page.locator('[data-dm-selected-count]').innerText(), selected);
    await page.locator('button[data-dm-workspace-view="tiles"]').click();
    assert.equal(await page.locator('[data-dm-updates]').getAttribute('data-dm-workspace-view'), 'tiles');
    assert.equal(await page.locator('[data-dm-selected-count]').innerText(), selected);
    await page.locator('[data-dm-update-search]').fill('mirror.kunde-15');
    assert.equal(await page.locator('[data-dm-update-filter="all"]').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('[data-dm-update-filter="attention"]').getAttribute('aria-pressed'), 'false');
    assert.equal(await page.locator('[data-dm-update-row]:visible').count(), 1);
    assert.match(await page.locator('[data-dm-update-row]:visible').innerText(), /mirror.kunde-15/);
    assert.equal(await page.locator('[data-dm-selected-count]').innerText(), selected);
    await page.locator('[data-dm-update-search]').fill('');
    for (const width of [1280, 736, 375]) {
        await page.setViewportSize({ width, height: 1000 });
        await page.screenshot({ path: 'build/browser/pro-' + width + '.png', fullPage: true });
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
        if (overflow) console.log('Updates overflow:', await page.evaluate(() => ({
            viewport: window.innerWidth, scrollWidth: document.documentElement.scrollWidth,
            elements: Array.from(document.querySelectorAll('body *')).filter(element => {
                const rect = element.getBoundingClientRect();
                return rect.width > 0 && rect.height > 0 && rect.right > window.innerWidth + 1;
            }).slice(-15).map(element => ({ tag: element.tagName, class: element.className, right: element.getBoundingClientRect().right, width: element.getBoundingClientRect().width })),
        })));
        assert.equal(overflow, false, 'horizontal overflow at ' + width);
    }

    // Exercise the real bulk engine after grouping; no backend request leaves this fixture.
    await page.setViewportSize({ width: 1280, height: 1000 });
    await page.evaluate(() => {
        window.__dmBrowserRequests = [];
        let first = true;
        window.fetch = async url => {
            const id = new URL(url).pathname.split('/').pop();
            window.__dmBrowserRequests.push(id);
            if (first) {
                first = false;
                await new Promise(resolve => { window.__dmBrowserRelease = resolve; });
            }
            const row = document.querySelector('[data-dm-update-row][data-installation-id="' + id + '"]').cloneNode(true);
            row.dataset.updateState = 'current'; row.dataset.releaseGap = '0';
            row.querySelector('.dm-update-state').textContent = 'Aktuell';
            row.querySelector('[data-dm-action="update-install"]')?.remove();
            return { ok: true, status: 200, url: window.location.href + '?dm_update=up_to_date', text: async () => row.outerHTML };
        };
    });
    await page.locator('[data-dm-check-selected]').click();
    await page.waitForFunction(() => document.querySelector('[data-dm-updates]').dataset.dmWorkspaceBusy === '1');
    assert.equal(await page.locator('button[data-dm-workspace-view="list"]').isDisabled(), true);
    assert.equal(await page.locator('[data-dm-update-progress]').isVisible(), true);
    assert.equal(await page.locator('[data-dm-update-row]:visible').count(), 10);
    await page.evaluate(() => window.__dmBrowserRelease());
    await page.waitForFunction(() => document.querySelector('[data-dm-updates]').dataset.dmWorkspaceBusy === '0');
    const requests = await page.evaluate(() => window.__dmBrowserRequests);
    assert.equal(requests.length, 10);
    assert.equal(new Set(requests).size, 10);
    assert.equal(await page.locator('.dm-workspace-group:visible').count(), 10);
    assert.equal(await page.locator('[data-dm-selected-count]').innerText(), selected);
    assert.equal(await page.locator('button[data-dm-workspace-view="list"]').isDisabled(), false);
    assert.equal(await page.locator('[data-dm-progress-title]').innerText(), 'Update-Prüfung abgeschlossen');

    // A failed single check must never end with a success message or an installation error.
    for (const outcome of ['check_failed', 'transport_error', 'http_error', 'blocked', 'current', 'available']) {
        await page.goto(pathToFileURL(resolve('build/browser/pro.html')).href);
        await page.evaluate(outcome => {
            window.__dmSingleRequests = 0;
            window.fetch = async url => {
                window.__dmSingleRequests += 1;
                if (outcome === 'transport_error') throw new TypeError('Failed to fetch');
                if (outcome === 'http_error') return { ok: false, status: 503 };
                if (outcome === 'blocked') {
                    return { ok: true, status: 200, url: window.location.href + '?dm_update=blocked', text: async () => '' };
                }

                const id = new URL(url).pathname.split('/').pop();
                const row = document.querySelector('[data-dm-update-row][data-installation-id="' + id + '"]').cloneNode(true);
                row.dataset.updateState = outcome;
                row.dataset.releaseGap = '0';
                row.querySelector('.dm-update-state').textContent = outcome === 'check_failed'
                    ? 'Prüfung fehlgeschlagen' : (outcome === 'current' ? 'Aktuell' : 'Update verfügbar');
                if (outcome !== 'available') row.querySelector('[data-dm-action="update-install"]')?.remove();
                const status = outcome === 'check_failed' ? 'error' : (outcome === 'current' ? 'up_to_date' : 'ready');
                return { ok: true, status: 200, url: window.location.href + '?dm_update=' + status, text: async () => row.outerHTML };
            };
        }, outcome);
        const singleRow = page.locator('[data-dm-update-row][data-installation-id="2"]');
        await singleRow.locator('[data-dm-action="update-check"] button').click();
        await page.waitForFunction(() => document.querySelector('[data-dm-updates]').dataset.dmWorkspaceBusy === '0');
        const failed = !['current', 'available'].includes(outcome);
        if (outcome === 'current') await page.locator('[data-dm-update-filter="all"]').click();
        assert.equal(await page.evaluate(() => window.__dmSingleRequests), 1);
        assert.equal(await singleRow.getAttribute('data-update-state'), failed ? 'check_failed' : outcome);
        assert.equal(await page.locator('[data-dm-progress-summary]').innerText(), failed ? '1 Fehler' : 'Prüfung erfolgreich abgeschlossen');
        assert.equal(await page.locator('[data-dm-update-progress]').evaluate(element => element.classList.contains('has-errors')), failed);
        assert.equal(await page.locator('[data-dm-check-failure-count]').innerText(), failed ? '2' : '1');
        assert.equal(await page.locator('[data-dm-install-failure-count]').innerText(), '1');
        assert.equal(await singleRow.locator('[data-dm-action="update-check"] button').isDisabled(), false);
        assert.equal(await page.locator('[data-dm-update-search]').isDisabled(), false);
        assert.equal(await page.locator('button[data-dm-workspace-view="list"]').isDisabled(), false);
        if (failed) {
            assert.doesNotMatch(await page.locator('[data-dm-update-progress]').innerText(), /erfolgreich/);
            assert.equal(await singleRow.locator('[data-dm-action="update-install"]').count(), 0);
        }
        if (outcome === 'check_failed') {
            await page.screenshot({ path: 'build/browser/single-check-failed.png', fullPage: true });
            // Retry after the target becomes reachable; stale failure styling must clear.
            await page.evaluate(() => {
                window.fetch = async () => ({
                    ok: true, status: 200, url: window.location.href + '?dm_update=up_to_date', text: async () => '',
                });
            });
            await singleRow.locator('[data-dm-action="update-check"] button').click();
            await page.waitForFunction(() => document.querySelector('[data-dm-updates]').dataset.dmWorkspaceBusy === '0');
            // Successful rows leave Handlungsbedarf, so inspect the result under Alle Installationen.
            await page.locator('[data-dm-update-filter="all"]').click();
            assert.equal(await singleRow.getAttribute('data-update-state'), 'current');
            assert.equal(await page.locator('[data-dm-progress-summary]').innerText(), 'Prüfung erfolgreich abgeschlossen');
            assert.equal(await page.locator('[data-dm-update-progress]').evaluate(element => element.classList.contains('has-errors')), false);
            assert.equal(await page.locator('[data-dm-check-failure-count]').innerText(), '1');
        }
    }

    // A restore result must disappear when a subsequent check or install starts,
    // including inline notices and notices inserted after page initialization.
    const proHtml = await readFile(resolve('build/browser/pro.html'), 'utf8');
    await page.route('https://maintend.example.test/**', route => route.fulfill({ contentType: 'text/html', body: proHtml }));
    await page.goto('https://maintend.example.test/updates?filter=all');
    const checkAgent = page.locator('[data-repair-check]:visible').first();
    const repairPanel = page.locator('[data-dm-repair]:visible').first();
    const modes = [];
    await page.route('**/pro/repair/*', route => {
        modes.push(new URLSearchParams(route.request().postData()).get('mode'));
        if (modes.at(-1) === 'agent-plan') {
            return route.fulfill({ json: { state: 'agent-preview', message: 'Agentenplan bereit', domain: 'kunde.example',
                approval: 'confirmed', from: 'a'.repeat(40), to: 'b'.repeat(40) } });
        }
        if (modes.at(-1) === 'agent-apply') {
            assert.equal(new URLSearchParams(route.request().postData()).get('approval'), 'confirmed');
            return route.fulfill({ json: { state: 'success', message: 'Agent aktualisiert' } });
        }
        return route.fulfill({ json: modes.length === 3
            ? { state: 'ok', message: 'Paketstand geprüft', agent_update: true }
            : { state: 'warning', message: 'Paketprüfung nicht erreichbar', agent_help: true,
                domain: 'kunde.example', manager_url: modes.length === 1
                    ? 'https://kunde.example/manager.php#/packages' : 'https://other.example/manager.php#/packages' } });
    });
    await checkAgent.click();
    const retryAgent = repairPanel.getByRole('button', { name: 'Agent erneut prüfen' });
    await retryAgent.waitFor();
    assert.equal(await repairPanel.locator('a').getAttribute('href'), 'https://kunde.example/manager.php#/packages');
    assert.equal(await repairPanel.locator('.dm-repair-apply').count(), 0);
    await retryAgent.click();
    await repairPanel.getByText('Bitte den Contao-Manager dieser Installation manuell öffnen.').waitFor();
    assert.equal(await repairPanel.locator('a').count(), 0);
    await retryAgent.click();
    await repairPanel.getByText('Paketstand geprüft').waitFor();
    assert.equal(await retryAgent.count(), 0);
    assert.deepEqual(modes, ['inspect', 'inspect', 'inspect']);
    await repairPanel.getByText('Agentenupdate prüfen').click();
    const updateAgent = repairPanel.getByText('Nur Remote-Agent aktualisieren');
    page.once('dialog', dialog => dialog.dismiss());
    await updateAgent.click();
    assert.deepEqual(modes.slice(3), ['agent-plan']);
    page.once('dialog', dialog => dialog.accept());
    await updateAgent.click();
    await repairPanel.getByText('Agent aktualisiert').waitFor();
    assert.deepEqual(modes.slice(3), ['agent-plan', 'agent-apply']);
    await page.unroute('**/pro/repair/*');
    page.on('dialog', dialog => dialog.accept());
    for (const action of ['update-check', 'update-install']) {
        await page.goto('https://maintend.example.test/updates?filter=all&dm_backup_restore=success&dm_backup_installation=2&dm_update_install=success&dm_installation=2');
        assert.equal(new URL(page.url()).search, '?filter=all');
        await page.evaluate(() => {
            const root = document.querySelector('[data-dm-updates]');
            root.insertAdjacentHTML('afterbegin', '<div class="dm-updates-result">Old restore</div><div class="dm-updates-result">Old update</div><div data-dm-backup-result>Old inline restore</div>');
            window.fetch = async url => {
                await new Promise(resolve => { window.__dmResultRelease = resolve; });
                const row = document.querySelector('[data-dm-update-row][data-installation-id="2"]').cloneNode(true);
                row.dataset.updateState = 'current'; row.dataset.releaseGap = '0';
                row.querySelector('[data-dm-action="update-install"]')?.remove();
                const result = new URL(url).pathname.includes('/install/') ? 'dm_update_install=success' : 'dm_update=up_to_date';
                return { ok: true, status: 200, url: window.location.origin + '/updates?' + result + '&dm_installation=2', text: async () => row.outerHTML };
            };
        });
        await page.locator('[data-dm-update-row][data-installation-id="2"] [data-dm-action="' + action + '"] button').click();
        await page.waitForFunction(() => typeof window.__dmResultRelease === 'function');
        assert.equal(await page.locator('.dm-updates-result, [data-dm-backup-result]').evaluateAll(nodes => nodes.every(node => node.hidden)), true);
        await page.evaluate(() => window.__dmResultRelease());
        await page.waitForFunction(() => document.querySelector('[data-dm-updates]').dataset.dmWorkspaceBusy === '0');
        assert.equal(await page.locator('.dm-updates-result:visible, [data-dm-backup-result]:visible').count(), 0);
    }

    await page.setViewportSize({ width: 1280, height: 1000 });
    for (const variant of ['free', 'pro', 'pro-readonly']) {
        await page.goto(pathToFileURL(resolve('build/browser/overview-' + variant + '.html')).href);
        assert.equal(await page.locator('[data-dm-domain]').count(), 60);
        assert.equal(await page.locator('[data-dm-installation]').count(), 80);
        assert.equal(await page.locator('[data-dm-domain]:visible').count(), 10);
        assert.equal(await page.locator('[data-dm-domain][open]').count(), 0);
        assert.equal(await page.locator('.domain-thumbnail img').count(), 60);
        const allScope = page.locator('.dm-workspace-scopes [data-dm-workspace-scope="all"]');
        const attentionScope = page.locator('.dm-workspace-scopes [data-dm-workspace-scope="attention"]');
        assert.equal(await allScope.getAttribute('aria-pressed'), 'true');
        assert.equal(await attentionScope.getAttribute('aria-pressed'), 'false');
        assert.match(await page.locator('.dm-workspace-pages').innerText(), /1–10 von 60 Hauptdomains/);
        assert.equal(await page.locator('form[action^="/pro/"]').count(), 0, 'maintenance actions belong on the Updates page');
        assert.equal(await page.getByRole('button', { name: /^Update prüfen|^Aktualisieren|^Sicherungen/, includeHidden: true }).count(), 0);
        assert.equal(await page.locator('a[href$="/contao"]').count(), 80);
        assert.equal(await page.locator('a[href$="/contao-manager.phar.php"]').count(), 80);
        if (variant === 'pro') {
            assert.equal(await page.locator('.dm-workspace-metrics [data-dm-workspace-scope="available"] strong').innerText(), '12');
            await attentionScope.click();
            assert.equal(await allScope.getAttribute('aria-pressed'), 'false');
            assert.equal(await attentionScope.getAttribute('aria-pressed'), 'true');
            assert.equal(await page.locator('[data-dm-domain]:visible').count(), 10);
            assert.match(await page.locator('.dm-workspace-pages').innerText(), /1–10 von 15 Hauptdomains/);
            assert.equal(await page.locator('[data-dm-domain]:visible').evaluateAll(domains => domains.every(domain => Number(domain.dataset.dmAttention) > 0)), true);
            await page.getByRole('button', { name: 'Weiter', exact: true }).click();
            assert.equal(await page.locator('[data-dm-domain]:visible').count(), 5);
            assert.match(await page.locator('.dm-workspace-pages').innerText(), /11–15 von 15 Hauptdomains/);
            await allScope.click();
            assert.equal(await page.locator('[data-dm-domain]:visible').count(), 10);
            assert.match(await page.locator('.dm-workspace-pages').innerText(), /1–10 von 60 Hauptdomains/);
            await page.reload();
            assert.equal(await allScope.getAttribute('aria-pressed'), 'true');
            assert.equal(await attentionScope.getAttribute('aria-pressed'), 'false');
            assert.match(await page.locator('.dm-workspace-pages').innerText(), /1–10 von 60 Hauptdomains/);
        }
        await page.locator('[data-dm-filter-search]').fill('mirror.kunde-15');
        assert.equal(await page.locator('[data-dm-domain]:visible').count(), 1);
        assert.equal(await page.locator('[data-dm-domain]:visible').getAttribute('open'), '');
        assert.match(await page.locator('[data-dm-installation]:visible').innerText(), /mirror.kunde-15/);
        if (variant === 'free') {
            assert.equal(await page.locator('form[action^="/pro/"]').count(), 0);
            await page.locator('[data-dm-pro-hint]').first().click({ force: true });
            assert.match(await page.locator('[data-dm-pro-hint-panel]').innerText(), /Nur in der Pro-Version möglich/);
            await page.locator('[data-dm-pro-hint-close]').click();
        }
        await page.locator('[data-dm-filter-search]').fill('');
        await page.locator('button[data-dm-workspace-view="tiles"]').click();
        for (const width of [1280, 736, 375]) {
            await page.setViewportSize({ width, height: 1000 });
            await page.screenshot({ path: 'build/browser/overview-' + variant + '-' + width + '.png', fullPage: true });
            const beyondViewport = await page.evaluate(() => Array.from(document.querySelectorAll('body *')).filter(element => {
                const rect = element.getBoundingClientRect();
                return rect.width > 0 && rect.height > 0 && rect.right > window.innerWidth + 1;
            }).slice(-8).map(element => ({ tag: element.tagName, class: element.className, right: element.getBoundingClientRect().right })));
            const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
            if (overflow) console.log('Overflow candidates:', beyondViewport);
            assert.equal(overflow, false, 'overview overflow at ' + width);
        }
        await page.setViewportSize({ width: 1280, height: 1000 });
    }
    assert.deepEqual(failures, []);
} finally {
    await browser.close();
}
