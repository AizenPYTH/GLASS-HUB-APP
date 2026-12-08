/* Page « Votre modèle » : ouverte par le client en scannant le QR affiché par le vendeur.
 * Détecte le modèle (detectDevice, recopié depuis src/features/model-finder/detect.ts), l'affiche
 * et l'envoie à la boutique avec le jeton du QR. Aucune donnée n'est lue sur la boutique.
 * Écrit sans syntaxe récente (?. ??) pour les anciens iPhone. Textes insérés via textContent. */
/* global GH_CONFIG, detectDevice, searchQueryFor, displayName */

var token = new URLSearchParams(window.location.search).get('c');
var detection = null;
var done = false;

function $(id) {
  return document.getElementById(id);
}

function setStatus(text, tone) {
  var el = $('status');
  el.textContent = text;
  el.className = 'status ' + (tone || 'info');
}

function showModel(title, code) {
  $('model').textContent = title;
  $('code').hidden = !code;
  $('code').textContent = code ? 'Référence : ' + code : '';
}

var ERRORS = {
  GH_LOOKUP_EXPIRED:
    'Ce QR code a expiré. Demandez au vendeur d’en afficher un nouveau, ou montrez-lui cet écran.',
  GH_LOOKUP_DONE: 'Votre modèle a déjà été envoyé au vendeur.',
  GH_TOO_MANY_ATTEMPTS: 'Trop d’envois pour ce QR code. Demandez au vendeur d’en afficher un nouveau.',
};

function send(payload) {
  if (!token) return Promise.resolve(false);
  var url = GH_CONFIG.supabaseUrl.replace(/\/+$/, '') + '/rest/v1/rpc/submit_model_lookup';
  return fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: GH_CONFIG.publishableKey,
      Authorization: 'Bearer ' + GH_CONFIG.publishableKey,
    },
    body: JSON.stringify({
      p_token: token,
      p_platform: detection.platform,
      p_brand: detection.brand,
      p_model_code: detection.modelCode,
      p_model_name: payload.name || null,
      p_candidates: detection.candidates.length ? detection.candidates : null,
      p_search_query: payload.name ? searchQueryFor(payload.name) : null,
      p_confirmed: !!payload.confirmed,
    }),
  })
    .then(function (response) {
      if (response.ok) return true;
      return response
        .json()
        .catch(function () {
          return {};
        })
        .then(function (body) {
          var key = body && typeof body.message === 'string' ? body.message : '';
          setStatus(ERRORS[key] || 'L’envoi n’a pas abouti. Montrez cet écran au vendeur.', 'error');
          if (key === 'GH_LOOKUP_DONE' || key === 'GH_LOOKUP_EXPIRED') done = true;
          return false;
        });
    })
    .catch(function () {
      setStatus('Pas de connexion internet : montrez cet écran au vendeur.', 'error');
      return false;
    });
}

/** Modèle choisi ou saisi par le client : envoi définitif. */
function confirmModel(name) {
  if (done) return;
  showModel(displayName(detection.brand, name), detection.modelCode);
  $('choices').hidden = true;
  $('manual').hidden = true;
  if (!token) {
    setStatus('Montrez cet écran au vendeur.', 'ok');
    return;
  }
  setStatus('Envoi au vendeur…', 'info');
  send({ name: name, confirmed: true }).then(function (ok) {
    if (ok) {
      done = true;
      setStatus('✓ Envoyé au vendeur. Il voit votre modèle sur son écran.', 'ok');
    }
  });
}

function settingsPath() {
  if (detection.platform === 'ios') return 'Réglages › Général › Informations › Nom du modèle';
  if (detection.platform === 'android') return 'Paramètres › À propos du téléphone';
  return 'les réglages du téléphone, rubrique « À propos »';
}

function showManual(intro) {
  $('manual').hidden = false;
  $('manual-hint').textContent = '';
  var lead = document.createTextNode((intro ? intro + ' ' : '') + 'Le nom exact se trouve dans ');
  var path = document.createElement('b');
  path.textContent = settingsPath();
  $('manual-hint').appendChild(lead);
  $('manual-hint').appendChild(path);
  $('manual-hint').appendChild(document.createTextNode('.'));
}

function showChoices() {
  $('choices').hidden = false;
  $('choices-hint').textContent = '';
  $('choices-hint').appendChild(
    document.createTextNode('Votre iPhone est l’un de ces modèles. Touchez le vôtre (en cas de doute : '),
  );
  var path = document.createElement('b');
  path.textContent = settingsPath();
  $('choices-hint').appendChild(path);
  $('choices-hint').appendChild(document.createTextNode(').'));
  var list = $('choices-list');
  if (detection.candidates.length > 4) list.className = 'choices-list many';
  detection.candidates.forEach(function (name) {
    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'choice';
    button.textContent = name;
    button.addEventListener('click', function () {
      confirmModel(name);
    });
    list.appendChild(button);
  });
}

function readHints() {
  var data = navigator.userAgentData;
  if (!data || typeof data.getHighEntropyValues !== 'function') return Promise.resolve(null);
  return data
    .getHighEntropyValues(['model'])
    .then(function (values) {
      return (values && values.model) || null;
    })
    .catch(function () {
      return null;
    });
}

function start() {
  if (!token) $('footer').textContent = 'Montrez cet écran au vendeur pour qu’il trouve la bonne vitre.';
  readHints().then(function (hintModel) {
    detection = detectDevice({
      userAgent: navigator.userAgent,
      hintModel: hintModel,
      screenWidth: window.screen.width,
      screenHeight: window.screen.height,
      pixelRatio: window.devicePixelRatio || 1,
      maxTouchPoints: navigator.maxTouchPoints || 0,
    });

    if (detection.modelName) {
      // Modèle certain : envoyé tout de suite.
      confirmModel(detection.modelName);
      return;
    }
    if (detection.platform === 'ios' && detection.candidates.length > 1) {
      showModel('iPhone', null);
      showChoices();
      if (token) setStatus('Taille d’écran envoyée au vendeur. Choisissez votre modèle.', 'info');
      send({ confirmed: false });
      return;
    }
    if (detection.platform === 'other') {
      showModel('Ouvrez ce lien sur votre téléphone', null);
      $('eyebrow').textContent = 'Ordinateur détecté';
      showManual('Ou tapez le nom du modèle ici.');
      return;
    }
    showModel(
      detection.isTablet ? 'Tablette' : detection.platform === 'ios' ? 'iPhone' : 'Téléphone Android',
      detection.modelCode,
    );
    showManual(detection.modelCode ? 'Le nom commercial n’a pas été reconnu.' : 'Le modèle n’est pas indiqué par le navigateur.');
    send({ confirmed: false });
  });
}

$('other').addEventListener('click', function () {
  $('choices').hidden = true;
  showManual('');
  $('manual-input').focus();
});

$('manual').addEventListener('submit', function (event) {
  event.preventDefault();
  var value = $('manual-input').value.replace(/\s+/g, ' ').trim();
  if (value.length < 2) {
    setStatus('Tapez le nom du modèle (au moins 2 caractères).', 'error');
    return;
  }
  confirmModel(value);
});

start();
