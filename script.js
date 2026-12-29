// Documentação da formação em Redes de Computadores — comportamento da página
(function(){
  /* Navegação por âncoras: salto instantâneo e realinhamento contínuo até
     fontes/imagens estabilizarem, para o destino não parar na seção anterior. */
  var alvo=null, geracao=0, raf=0, observador=null;

  function deslocamento(){
    var nav=document.querySelector('nav.chips');
    if(nav && window.getComputedStyle(nav).position==='sticky'){
      return Math.ceil(nav.getBoundingClientRect().height)+12;
    }
    return 12;
  }
  function posicaoDestino(el){
    return Math.max(0, el.getBoundingClientRect().top + window.pageYOffset - deslocamento());
  }
  function alinhar(){
    if(!alvo) return 0;
    var el=document.getElementById(alvo);
    if(!el) return 0;
    var destino=posicaoDestino(el);
    if(Math.abs(window.pageYOffset-destino)>1){
      window.scrollTo(0,destino);
    }
    return destino;
  }
  function parar(){
    geracao++;
    alvo=null;
    if(raf) cancelAnimationFrame(raf);
    raf=0;
    if(observador){ observador.disconnect(); observador=null; }
  }
  function ir(id){
    if(!document.getElementById(id)) return;
    parar();
    alvo=id;
    var minhaGeracao=geracao;
    var inicio=performance.now();
    var assinatura='';
    var quadrosEstaveis=0;

    alinhar();

    if('ResizeObserver' in window){
      observador=new ResizeObserver(function(){
        if(minhaGeracao!==geracao) return;
        quadrosEstaveis=0;
        alinhar();
      });
      observador.observe(document.documentElement);
      if(document.body) observador.observe(document.body);
    }
    if(document.fonts && document.fonts.ready){
      document.fonts.ready.then(function(){
        if(minhaGeracao===geracao){ quadrosEstaveis=0; alinhar(); }
      });
    }

    function quadro(agora){
      if(minhaGeracao!==geracao || !alvo) return;
      var el=document.getElementById(alvo);
      if(!el){ parar(); return; }
      alinhar();
      var novaAssinatura=[
        Math.round(el.getBoundingClientRect().top+window.pageYOffset),
        document.documentElement.scrollHeight,
        window.innerWidth,
        window.innerHeight
      ].join('|');
      if(novaAssinatura===assinatura) quadrosEstaveis++;
      else { assinatura=novaAssinatura; quadrosEstaveis=0; }

      var decorrido=agora-inicio;
      if((decorrido>=1800 && quadrosEstaveis>=50) || decorrido>=8000){
        alinhar();
        parar();
        return;
      }
      raf=requestAnimationFrame(quadro);
    }
    raf=requestAnimationFrame(quadro);
  }

  document.querySelectorAll('.indice a[href^="#"] , nav.chips a[href^="#"]').forEach(function(a){
    a.addEventListener('click',function(e){
      var id=a.getAttribute('href').slice(1);
      if(!document.getElementById(id)) return;
      e.preventDefault();
      history.pushState(null,'','#'+id);
      ir(id);
    });
  });

  /* Qualquer gesto manual depois do clique cancela o realinhamento. */
  ['wheel','touchstart','pointerdown'].forEach(function(ev){
    window.addEventListener(ev,function(){ if(alvo) parar(); },{passive:true});
  });
  window.addEventListener('keydown',function(e){
    if(['ArrowDown','ArrowUp','PageDown','PageUp','Home','End',' '].indexOf(e.key)>=0 && alvo) parar();
  });
  document.addEventListener('load',function(e){
    if(alvo && e.target && e.target.tagName==='IMG') alinhar();
  },true);
  window.addEventListener('resize',function(){ if(alvo) alinhar(); },{passive:true});
  window.addEventListener('orientationchange',function(){ if(alvo) alinhar(); },{passive:true});
  window.addEventListener('popstate',function(){
    if(location.hash.length>1) ir(location.hash.slice(1));
  });

  if(location.hash.length>1){
    var idInicial=location.hash.slice(1);
    if(document.getElementById(idInicial)) ir(idInicial);
  }
})();

(function(){
  /* lightbox com zoom (pinça, toque duplo, botões) e arrasto */
  var lb = document.getElementById('lightbox');
  var lbImg = document.getElementById('lb-img');
  var lbLeg = document.getElementById('lb-legenda');
  var lbPalco = document.getElementById('lb-palco');
  var lbNivel = document.getElementById('lb-nivel');
  var lbInteiro = document.getElementById('lb-inteiro');
  var ultimoFoco=null; var escala = 1, tx = 0, ty = 0, srcRecorte = '', srcInteiro = '', vendoInteiro = false;

  function aplicar(){
    lbImg.style.transform = 'translate(' + tx + 'px,' + ty + 'px) scale(' + escala + ')';
    var pct = (lbImg.naturalWidth && lbImg.offsetWidth) ? escala * lbImg.offsetWidth / lbImg.naturalWidth * 100 : escala * 100;
    lbNivel.textContent = Math.round(pct) + '%';
  }
  function limitar(){
    var r = lbPalco.getBoundingClientRect();
    var maxX = Math.max(0, (lbImg.offsetWidth * escala - r.width) / 2 + 40);
    var maxY = Math.max(0, (lbImg.offsetHeight * escala - r.height) / 2 + 40);
    tx = Math.max(-maxX, Math.min(maxX, tx));
    ty = Math.max(-maxY, Math.min(maxY, ty));
  }
  function zoomPara(nova, cx, cy){
    nova = Math.max(1, Math.min(6, nova));
    if (cx !== undefined){
      var r = lbPalco.getBoundingClientRect();
      var px = cx - r.left - r.width / 2, py = cy - r.top - r.height / 2;
      tx = px - (px - tx) * (nova / escala);
      ty = py - (py - ty) * (nova / escala);
    }
    escala = nova;
    if (escala === 1){ tx = 0; ty = 0; }
    limitar(); aplicar();
  }
  function resetZoom(){ escala = 1; tx = 0; ty = 0; aplicar(); }
  lbImg.addEventListener('load', aplicar);

  document.querySelectorAll('.shot').forEach(function(shot){
    shot.setAttribute('tabindex','0'); shot.setAttribute('role','button'); shot.setAttribute('aria-label','Ampliar imagem: '+(shot.querySelector('img').alt||'print do projeto')); shot.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();shot.click();}}); shot.addEventListener('click', function(){ ultimoFoco=shot;
      var img = shot.querySelector('img');
      srcRecorte = img.src;
      srcInteiro = img.dataset.inteiro || '';
      vendoInteiro = false;
      lbImg.src = srcRecorte; lbImg.alt = img.alt;
      lbLeg.textContent = shot.dataset.legenda || '';
      lbInteiro.hidden = !srcInteiro;
      lbInteiro.textContent = 'Ver imagem inteira';
      resetZoom();
      lb.classList.add('aberto'); document.getElementById('lb-fechar').focus();
      /* print de texto abre já ampliado num tamanho legível, começando pelo canto superior esquerdo */
      if (!img.classList.contains('foto') && lbImg.naturalWidth){
        var palco = lbPalco.getBoundingClientRect();
        if (lbImg.naturalWidth > palco.width * 1.4){
          escala = Math.min(3.2, lbImg.naturalWidth / (palco.width * 1.15));
          var w = lbImg.offsetWidth * escala, h = lbImg.offsetHeight * escala;
          tx = Math.max(0, (w - palco.width) / 2 + 10);
          ty = h > palco.height ? (h - palco.height) / 2 + 10 : 0;
          limitar(); aplicar();
        }
      }
      document.body.style.overflow = 'hidden';
    });
  });
  function fecharLb(){
    lb.classList.remove('aberto');
    document.body.style.overflow = '';
    if(ultimoFoco) ultimoFoco.focus();
  }
  document.getElementById('lb-fechar').addEventListener('click', fecharLb);
  document.getElementById('lb-mais').addEventListener('click', function(){ zoomPara(escala * 1.5); });
  document.getElementById('lb-menos').addEventListener('click', function(){ zoomPara(escala / 1.5); });
  lbInteiro.addEventListener('click', function(){
    vendoInteiro = !vendoInteiro;
    lbImg.src = vendoInteiro ? srcInteiro : srcRecorte;
    lbInteiro.textContent = vendoInteiro ? 'Ver recorte' : 'Ver imagem inteira';
    resetZoom();
  });
  document.addEventListener('keydown', function(e){
    if (!lb.classList.contains('aberto')) return;
    if (e.key === 'Escape') fecharLb();
    if (e.key === 'Tab'){ var f=lb.querySelectorAll('button:not([hidden])'); if(f.length){ var primeiro=f[0], ultimo=f[f.length-1]; if(e.shiftKey && document.activeElement===primeiro){e.preventDefault();ultimo.focus();} else if(!e.shiftKey && document.activeElement===ultimo){e.preventDefault();primeiro.focus();} } }
    if (e.key === '+' || e.key === '=') zoomPara(escala * 1.5);
    if (e.key === '-') zoomPara(escala / 1.5);
  });

  var ponteiros = {}, ultimoToque = 0, distPinca = 0, escalaPinca = 1;
  lbPalco.addEventListener('pointerdown', function(e){
    ponteiros[e.pointerId] = {x: e.clientX, y: e.clientY};
    lbPalco.setPointerCapture(e.pointerId);
    lbImg.classList.add('arrastando');
    var ids = Object.keys(ponteiros);
    if (ids.length === 2){
      var a = ponteiros[ids[0]], b = ponteiros[ids[1]];
      distPinca = Math.hypot(a.x - b.x, a.y - b.y);
      escalaPinca = escala;
    }
    var agora = Date.now();
    if (ids.length === 1 && agora - ultimoToque < 320){
      zoomPara(escala > 1 ? 1 : 2.5, e.clientX, e.clientY);
      ultimoToque = 0;
    } else ultimoToque = agora;
  });
  lbPalco.addEventListener('pointermove', function(e){
    var p = ponteiros[e.pointerId];
    if (!p) return;
    var dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    var ids = Object.keys(ponteiros);
    if (ids.length === 2 && distPinca > 0){
      var a = ponteiros[ids[0]], b = ponteiros[ids[1]];
      var d = Math.hypot(a.x - b.x, a.y - b.y);
      zoomPara(escalaPinca * d / distPinca, (a.x + b.x) / 2, (a.y + b.y) / 2);
    } else if (ids.length === 1 && escala > 1){
      tx += dx; ty += dy; limitar(); aplicar();
    }
  });
  function soltar(e){
    delete ponteiros[e.pointerId];
    if (!Object.keys(ponteiros).length) lbImg.classList.remove('arrastando');
    distPinca = 0;
  }
  lbPalco.addEventListener('pointerup', soltar);
  lbPalco.addEventListener('pointercancel', soltar);
  lbPalco.addEventListener('wheel', function(e){
    e.preventDefault();
    zoomPara(escala * (e.deltaY < 0 ? 1.15 : 1 / 1.15), e.clientX, e.clientY);
  }, {passive: false});
})();
