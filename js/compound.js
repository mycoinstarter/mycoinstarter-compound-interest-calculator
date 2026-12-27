/* Standalone English UI adapted from the MyCoinStarter online calculator. */
(() => {
    'use strict';
    const {project} = globalThis.MyCoinStarterMath;
    const original = 'https://mycoinstarter.com/compound-interest-calculator';
    const el = key => document.getElementById('ci-' + key);
    const form = el('form'), slider = el('year'), chart = el('chart');
    const fields = [...form.querySelectorAll('input,select')];
    const compact = new Intl.NumberFormat('en-US', {notation:'compact', maximumFractionDigits:1});
    const duration = n => n + (n === 1 ? ' year' : ' years');
    let rows = null, plan = null, money = null;
    const shareNotice = 'Plan links contain your amounts and rates. Share only if you are comfortable with that.';

    function draw(ctx, width, height, index) {
        const left = Math.min(60, width * .23), right = width - 12, floor = height - 27;
        const max = Math.max(1, ...rows.flatMap(r => [r.balance, r.paid]));
        const x = yr => left + (right-left)*yr/plan.years;
        const y = value => floor - (floor-16)*value/max;
        ctx.fillStyle = '#fff';
        ctx.fillRect(0,0,width,height);
        ctx.font = '12px system-ui';
        ctx.textAlign = 'right';
        for (let i=0; i<=4; i++) {
            const value = max*i/4;
            ctx.fillStyle = '#506961';
            ctx.fillText(compact.format(value),left-7,y(value)+4,Math.max(1,left-9));
            ctx.fillStyle = '#e0ebe5';
            ctx.fillRect(left,y(value),right-left,1);
        }
        ctx.fillStyle = '#506961';
        ctx.textAlign = 'center';
        const ticks = Math.min(plan.years, Math.max(1,Math.floor((right-left)/60)));
        for (let i=0; i<=ticks; i++) {
            const year = Math.round(i*plan.years/ticks);
            ctx.fillText(year,x(year),height-6);
        }
        function line(key) {
            ctx.beginPath();
            rows.forEach((row,i) => {
                if (i===0) ctx.moveTo(x(row.year),y(row[key]));
                else ctx.lineTo(x(row.year),y(row[key]));
            });
        }
        line('balance');
        ctx.lineTo(right,floor); ctx.lineTo(left,floor); ctx.closePath();
        const gradient = ctx.createLinearGradient(0,0,0,floor);
        gradient.addColorStop(0,'#63d9a8aa'); gradient.addColorStop(1,'#63d9a80c');
        ctx.fillStyle = gradient; ctx.fill();
        line('balance'); ctx.strokeStyle = '#116b56'; ctx.lineWidth = 3; ctx.stroke();
        line('paid'); ctx.setLineDash([6,4]); ctx.strokeStyle = '#ac7119'; ctx.lineWidth = 2; ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#116b56'; ctx.fillRect(x(index),16,1,floor-16);
        ctx.beginPath(); ctx.arc(x(index),y(rows[index].balance),5,0,2*Math.PI); ctx.fill();
        ctx.textAlign = 'left';
    }
    function inspect() {
        if (!rows || !chart.clientWidth || !chart.clientHeight) return;
        const index = Math.max(0, Math.min(plan.years, Number(slider.value)));
        const row = rows[index];
        el('readout').textContent = 'Year '+row.year+' · Balance '+money(row.balance)+' · Deposits '+money(row.paid);
        const scale = window.devicePixelRatio || 1;
        const width = chart.clientWidth, height = chart.clientHeight;
        chart.width = Math.round(width*scale); chart.height = Math.round(height*scale);
        const ctx = chart.getContext('2d');
        if (ctx) {ctx.scale(scale,scale); draw(ctx,width,height,index);}
    }
    slider.addEventListener('input',inspect);
    const pickYear = event => {
        if (!rows || !chart.clientWidth) return;
        if (event.type === 'pointermove' && event.pointerType !== 'mouse') return;
        const left = Math.min(60,chart.clientWidth*.23);
        const value = Math.round((event.offsetX-left)/Math.max(1,chart.clientWidth-left-12)*plan.years);
        slider.value = Math.max(0,Math.min(plan.years,value));
        inspect();
    };
    chart.addEventListener('pointermove',pickYear);
    chart.addEventListener('click',pickYear);
    if (typeof ResizeObserver === 'function') new ResizeObserver(inspect).observe(chart);
    else window.addEventListener('resize',inspect);

    function comparison(id,pairs) {
        el(id).replaceChildren(...pairs.map(([label, amount]) => {
            const div = document.createElement('div'), value = document.createElement('b');
            div.className = 'ci-row';
            value.textContent = money(amount);
            div.append(label,value);
            return div;
        }));
    }

    function update() {
        el('message').textContent = shareNotice;
        const invalid = fields.find(f => !f.validity.valid);
        el('more').hidden = el('result').hidden = !!invalid;
        el('error').hidden = !invalid;
        el('error').textContent = invalid ? invalid.labels[0].firstChild.textContent.trim()+' — '+invalid.validationMessage : '';
        if (invalid) {
            rows = null;
            el('assume').textContent = '';
            if (el('options').contains(invalid)) el('options').open = true;
            return;
        }
        plan = Object.fromEntries(fields.map(f => [f.name, f.name==='currency' ? f.value : Number(f.value)]));
        const {years,currency,rate,inflation,increase} = plan;
        const format = new Intl.NumberFormat('en-US', {
            style:'currency', currency, minimumFractionDigits:0,
            maximumFractionDigits:['JPY','VND','IDR'].includes(currency) ? 0 : 2
        });
        money = n => Math.abs(n)>=1e12 ? currency+' '+n.toExponential(3) : format.format(Math.round(n*100)/100 || 0);
        rows = project(plan);
        const last = rows.at(-1);
        el('assume').textContent = 'Nominal rate, compounded '+form.elements.frequency.selectedOptions[0].text.toLowerCase()+
            '. Month-end deposits increase '+increase+'% a year. Inflation: '+inflation+'%. Illustrative only.';
        el('unit').textContent = currency;
        el('horizon').textContent = 'Projected balance after '+duration(years);
        el('total').textContent = money(last.balance);
        for (const key of ['paid','gain','real']) el(key).textContent = money(last[key]);
        slider.max = years;
        slider.value = years;
        inspect();

        const delays = [0,1,5,10].filter(delay => delay<years);
        comparison('wait', delays.map(delay => [
            delay ? 'In '+duration(delay) : 'Today', rows[years-delay].balance
        ]));
        if (years===1) el('wait').append('Choose at least two years to compare starting dates.');
        comparison('compare', [rate-2,rate,rate+2].filter(r => r>=-50 && r<=50)
            .map(r => [Number(r.toFixed(2))+'%'+(r===rate?' · Your rate':''),project({...plan,rate:r}).at(-1).balance]));
        const share = last.balance ? Math.round(1000*last.paid/last.balance)/10 : 0;
        el('ring').hidden = last.gain < 0 || last.balance===0;
        el('ring').style.background = 'conic-gradient(#116b56 '+share+'%, #86dcb6 0)';
        el('split').textContent = !last.balance ? 'Add an investment or monthly deposit to see the breakdown.' :
            last.gain < 0 ? 'Projected loss of '+money(-last.gain)+' on '+money(last.paid)+' invested.' :
            share+'% deposits (dark green) and '+Number((100-share).toFixed(1))+'% growth (mint).';
        el('rows').replaceChildren(...rows.map(row => {
            const tr = document.createElement('tr');
            for (const value of [row.year,money(row.paid),money(row.gain),money(row.balance),money(row.real)]) {
                tr.insertCell().textContent = value;
            }
            return tr;
        }));
    }

    function download(blob,name) {
        if (!blob) {el('message').textContent='Export unavailable in this browser.'; return;}
        const anchor=document.createElement('a');
        anchor.href=URL.createObjectURL(blob);
        anchor.download='MyCoinStarter-'+name;
        document.body.append(anchor);
        anchor.click();
        anchor.remove();
        setTimeout(() => URL.revokeObjectURL(anchor.href),30000);
    }
    el('csv').addEventListener('click', () => {
        if (!rows) return;
        const lines=rows.map(row => [row.year,...[row.paid,row.gain,row.balance,row.real].map(n=>n.toFixed(2)),plan.currency].join(','));
        download(new Blob([['Year,Invested,Net growth,Balance,Inflation adjusted,Currency',...lines].join('\r\n')],{type:'text/csv;charset=utf-8'}),'annual.csv');
    });
    el('link').addEventListener('click', async () => {
        if (!rows) return;
        // A file:// path cannot be shared and may expose a private local directory.
        // In offline mode, make a compatible link to the original online tool.
        const url = new URL(location.protocol==='file:' ? original : location.href);
        url.search = '';
        url.hash = 'plan='+new URLSearchParams(plan);
        try {
            await navigator.clipboard.writeText(url.href);
            el('message').textContent = 'Plan link copied. Anyone with the link can see your inputs.';
        } catch {
            window.prompt('Copy your plan link. It includes your entered amounts and rates.',url.href);
        }
    });
    // Exact standard favicon.svg, embedded only for a safe origin-clean PNG export.
    const brandAsset = 'data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2064%2064%22%3E%0A%20%20%3Crect%20width%3D%2264%22%20height%3D%2264%22%20rx%3D%2218%22%20fill%3D%22%23116b56%22%2F%3E%0A%20%20%3Cg%20transform%3D%22translate(9.6%209.6)%20scale(1.4)%22%20fill%3D%22none%22%20stroke%3D%22%23fff%22%20stroke-width%3D%222.5%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%0A%20%20%20%20%3Cpath%20d%3D%22M5%2010%2016%204l11%206-11%206L5%2010Zm0%206%2011%206%2011-6M5%2022l11%206%2011-6%22%2F%3E%0A%20%20%3C%2Fg%3E%0A%3C%2Fsvg%3E%0A';
    el('image').addEventListener('click', async () => {
        if (!rows) return;
        // Snapshot synchronously: don't mix parameters if the user edits inputs while loading the logo.
        const savedRows=rows, savedPlan=plan, savedMoney=money;
        const canvas=document.createElement('canvas');
        canvas.width=1200; canvas.height=800;
        const c=canvas.getContext('2d');
        if (!c) {el('message').textContent='Image export unavailable.'; return;}
        c.fillStyle='#073b32'; c.fillRect(0,0,1200,800);
        function print(t,x,y,size,color='#fff',maxWidth=1080) {
            c.font='bold '+size+'px system-ui'; c.fillStyle=color; c.textAlign='left';
            c.fillText(t,x,y,maxWidth);
        }
        print('MyCoinStarter  /  Compound interest',126,77,30,'#a2f4c8',1014);
        print(savedMoney(savedRows.at(-1).balance)+' after '+duration(savedPlan.years),60,165,66);
        print(savedMoney(savedPlan.initial)+' initially  +  '+savedMoney(savedPlan.monthly)+' monthly  ·  '+savedPlan.rate+'% nominal',60,220,25);
        print(savedPlan.frequency+' periods/year  ·  Deposit increase '+savedPlan.increase+'%  ·  Inflation '+savedPlan.inflation+'%',60,264,22,'#a2f4c8');
        c.save(); c.translate(60,300); c.scale(2,2);
        draw(c,540,184,savedPlan.years);
        c.restore();
        print('Illustrative projection only. Returns vary.  ·  mycoinstarter.com',60,749,24);
        try {
            const logo=new Image();
            await new Promise((resolve,reject) => {
                logo.onload=resolve; logo.onerror=reject; logo.src=brandAsset;
            });
            c.drawImage(logo,60,35,48,48);
        } catch {
            // The export remains usable with the MyCoinStarter wordmark if image decode fails.
        }
        canvas.toBlob(blob=>download(blob,'projection.png'),'image/png');
    });

    function loadPlan() {
        if (location.hash.startsWith('#plan=')) {
            const params=new URLSearchParams(location.hash.slice(6));
            for (const field of fields) {
                if (!params.has(field.name)) continue;
                const prev=field.value;
                field.value=params.get(field.name);
                if (field.value==='' || !field.validity.valid) field.value=prev;
            }
        }
        update();
    }
    form.addEventListener('input',update);
    form.addEventListener('submit',event => {
        event.preventDefault();
        if (rows) el('result').scrollIntoView({block:'start'});
    });
    form.addEventListener('reset',() => {
        if (location.hash.startsWith('#plan=')) {
            try {history.replaceState(null,'',location.href.split('#')[0]);} catch {location.hash='';}
        }
        setTimeout(update,0);
    });
    window.addEventListener('hashchange',loadPlan);
    loadPlan();
})();
