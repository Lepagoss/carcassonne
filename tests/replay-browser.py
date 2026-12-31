"""Run with Python Playwright, system Chromium and a local static server on port 8123."""
import json
import subprocess
from playwright.sync_api import sync_playwright, expect

fixture = """
import {make, exported, history} from './tests/replay-fixture.mjs';
const {s,penalties}=make(22,2), room={session:s,turnPenalties:penalties};
console.log(JSON.stringify({...exported(room),actor:'p1',remaining:{},
  historyDelta:history(room),historyFrom:0}));
"""
state = json.loads(subprocess.check_output(['node','--input-type=module','-e',fixture]))
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium')
    for width, height in [(390,844),(1280,900)]:
        page = browser.new_page(viewport=dict(width=width,height=height))
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.route('**/api/rooms/**', lambda route: route.fulfill(json=state))
        page.goto('http://localhost:8123/online.html#account='+'a'*32)
        page.click('#btnOpenReplay')
        page.click('#replayReview details:first-of-type summary')
        graph = page.get_by_role('slider',name='Позиция в повторе')
        slider = page.locator('#replaySlider')
        expect(graph).to_have_attribute('aria-valuenow','0')
        box = graph.bounding_box()
        assert box['x'] >= 0 and box['x'] + box['width'] <= width
        graph.click(position={'x':box['width']*(32+236*36/71)/280,'y':40})
        expect(slider).to_have_value('36')
        graph.press('ArrowLeft')
        expect(slider).to_have_value('35')
        graph.press('ArrowRight')
        expect(slider).to_have_value('36')
        graph.press('End')
        expect(slider).to_have_value(str(state['revision']))
        page.locator('#replayReview details:first-of-type select').select_option(index=1)
        expect(graph).to_have_attribute('aria-valuenow',str(state['revision']))
        assert graph.get_attribute('aria-valuetext').startswith('P1, Итог')
        graph.press('Home')
        expect(slider).to_have_value('0')
        page.locator('#replayReview > select').select_option(index=1)
        expect(graph).to_have_attribute('aria-valuenow','24')
        page.click('#replayMoments summary')
        moments = page.locator('#replayMoments')
        moments.locator('select').first.select_option(index=1)
        moments.locator('select').last.select_option('city')
        graph.press('Home')
        moments.get_by_role('button',name='Ход 24 · Город · P0 +8').click()
        expect(slider).to_have_value('24')
        trial = page.locator('#replayTrial')
        page.get_by_role('button',name='Попробовать другой ход · №24').click()
        expect(trial).to_be_visible()
        assert trial.evaluate('(el) => el.scrollWidth <= el.clientWidth')
        trial.locator('select').first.select_option(index=0)
        expect(trial.locator('tbody')).to_contain_text('8 → 0 (-8)')
        trial.get_by_text('Вернуть сыгранный ход').click()
        expect(trial.locator('tbody')).to_contain_text('8 → 8 (0)')
        page.keyboard.press('Escape')
        expect(trial).to_have_count(0)
        expect(slider).to_have_value('24')
        page.click('#replayFirst')
        page.get_by_role('button',name='Попробовать другой ход · №1').click()
        trial.locator('[data-board] button').first.click()
        trial.locator('select').last.select_option(index=1)
        expect(trial.locator('[data-board] button span')).to_have_count(1)
        expect(trial.locator('tbody tr')).to_have_count(2)
        trial.get_by_text('К повтору').click()
        expect(slider).to_have_value('0')
        moments.locator('select').last.select_option('')
        moments.get_by_role('button',name='Финальный подсчёт · P0').click()
        expect(slider).to_have_value(str(state['revision']))
        page.click('#replayExit')
        page.click('#btnOpenReplay')
        expect(page.locator('#replayReview details')).to_have_count(2)
        assert not errors, errors
        page.close()
