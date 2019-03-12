$(document).ready(() => {

  SoundCloudAPI.init();
  SoundCloudAPI.loadTracks();

  $('.play').on('click', () => {
    $('.play, .pause').toggleClass("play pause");
    audio.paused ? vizPlay() : audio.pause();
  });

  $(document).on('keyup', (e) => {
    if(e.which === 13 || e.which === 32) {
      $('.play, .pause').toggleClass("play pause");
      audio.paused ? vizPlay() : audio.pause();
    };
  });

  $("#skip").on('click', () => {
    playerControls("skip");
  });

  $(document).on('keyup', (e) => {
    if(e.which === 39) {
      playerControls("skip");
    };
  });

  $("#rewind").on('click', () => {
    playerControls("back");
  });

  $(document).on('keyup', (e) => {
    if(e.which === 37) {
      playerControls("back");
    };
  });

  $('.heart').on('click', () => {
    $('.heart, .hearted').toggleClass("heart hearted");
  });

  $('.mood_tab').on('click', (e) => {
    if(!audio.paused) {
      $('.pause').attr("class", "play");
      audio.pause();
    };
    let mood = e.currentTarget.id;
    SoundCloudAPI.loadTracks(mood=mood);
    setTimeout(function() {
      barColor = changeBarColor(mood);
    }, 1000);
    player.loadPlaylist({'list': getMoodPlaylistId(mood)});
    player.mute();
    player.setShuffle(true);
    player.playVideo();
  });

  // $('.progress').on('click', (e) => {
  //   alert(`${e.pageX}, ${e.pageY}`);
  // });

  $("audio").on('ended', function() {
    playerControls("skip");
  });

  $(".track_controller").on("mouseenter", () => {
    $("#rewind, #skip, .play, .pause").fadeIn(500);
  }).on("mouseleave", (e) => {
    if((!$(e.toElement).hasClass('album_art')) && (!$(e.toElement).hasClass('heart')) &&
        (!$(e.toElement).hasClass('play')) && (!$(e.toElement).hasClass('pause')) &&
        (!$(e.toElement).is('#rewind')) && (!$(e.toElement).is('#skip')) ) {
      $("#rewind, #skip, .play, .pause").fadeOut(500);
    }
  });

  $("#track_link, #artist_link").mouseenter(function(e) {
    $('#track').css({"pointer-events": 'none'});
    if($(document.elementFromPoint(e.clientX, e.clientY)).is('#inner_oval')) {
      $('#track').css({"pointer-events": 'auto'});
    } else if ($(document.elementFromPoint(e.clientX, e.clientY)).hasClass('pie') ||
               $(document.elementFromPoint(e.clientX, e.clientY)).is('#label')) {
      $('#track').css({"pointer-events": 'none'});
      $(document.elementFromPoint(e.clientX, e.clientY)).on("click", function() {
        $(this).trigger('click');
      })
    }
    setTimeout(function() {$('#track').css({"pointer-events": 'auto'})}, 2000)
  });

// end of document.onready
});

const moodPlaylists = {
  'happy': 'PLGidR7UtSQlKmIFX2RtcR2LB5-WR3bK01',
  'rage': 'PLGidR7UtSQlJ9DwZoCSxts7zIln-hSF-I',
  'energetic': 'PLGidR7UtSQlIcgyxcxKDf9pdlYfFdZIhZ',
  'chill': 'PLGidR7UtSQlJJwTMYGkBGrMzS_UHv0EcN',
  'sexy': 'PLGidR7UtSQlJVDIzfr9UN1Zr2A3js2aoN',
  'bummed': 'PLGidR7UtSQlIXCf_4_yOolK3fEHAk7qwO',
  'default': 'PLGidR7UtSQlI1CX_Ld2-YzusQ2ZEg1MlH'
};

function getMoodPlaylistId(mood) {
  switch(mood) {
    case 'happy':
      return 'PLGidR7UtSQlKmIFX2RtcR2LB5-WR3bK01';
      break;
    case 'rage':
      return 'PLGidR7UtSQlJ9DwZoCSxts7zIln-hSF-I';
      break;
    case 'energetic':
      return 'PLGidR7UtSQlIcgyxcxKDf9pdlYfFdZIhZ';
      break;
    case 'chill':
      return 'PLGidR7UtSQlJJwTMYGkBGrMzS_UHv0EcN';
      break;
    case 'sexy':
      return 'PLGidR7UtSQlJVDIzfr9UN1Zr2A3js2aoN';
      break;
    case 'bummed':
      return 'PLGidR7UtSQlIXCf_4_yOolK3fEHAk7qwO';
      break;
    default:
      return 'PLGidR7UtSQlI1CX_Ld2-YzusQ2ZEg1MlH';
      break;
  };
};

var player;
function onYouTubeIframeAPIReady() {
  player = new YT.Player('player', {
    events: {'onReady': onPlayerReady},
    playerVars: {
      listType: 'playlist',
      list: 'PLGidR7UtSQlI1CX_Ld2-YzusQ2ZEg1MlH',
      controls: 0,
      disablekb: 1,
      fs: 0,
      iv_load_policy: 3,
      showinfo: 0,
      rel: 0,
      autohide: 1,
      loop: 1
    }
  });
}

function onPlayerReady(event) {
  event.target.mute();
  event.target.setShuffle(true);
  event.target.playVideo();
};

var canvas, context, ctx, center_x, center_y, radius,
    x_end, y_end, bar_height, frequency_array;
const apiKey = "4vW3w2cjmyP60Zw4VGgK8ARmA6Qe0xfv";
const urlString = "/stream?client_id=";
let last, prev, barColor, mood;

const bars = 400;
const bar_width = 2;

let audio = new Audio();
audio.setAttribute("ontimeupdate", "udpateProgress()");
audio.setAttribute("crossorigin", "anonymous");
document.body.appendChild(audio);


function vizPlay(){
    if(context == undefined) {
      context = new (window.AudioContext || window.webkitAudioContext)();
      analyser = context.createAnalyser();

      source = context.createMediaElementSource(audio);
      source.connect(analyser);
      analyser.connect(context.destination);
    };

    frequency_array = new Uint8Array(analyser.frequencyBinCount);
    audio.play();
    animationLooper();
}

function animationLooper(){

    // set to the size of device
    canvas = document.getElementById("renderer");
    // bgSize = document.getElementsByClassName("bg")[0];
    // bgSize = document.getElementById("player");
    bgSize = document.getElementsByClassName("holder")[0];
    canvas.width = bgSize.clientWidth;
    canvas.height = bgSize.clientHeight;
    ctx = canvas.getContext("2d");

    // find the center of the window
    center_x = canvas.width / 2;
    center_y = canvas.height / 2;
    radius = 200;

    //draw a circle
    ctx.beginPath();
    ctx.arc(center_x,center_y,radius,0,2*Math.PI);
    ctx.stroke();

    analyser.getByteFrequencyData(frequency_array);
    for(var i = 0; i < bars; i++){

        //divide a circle into equal parts
        rads = Math.PI * 2 / bars;
        bar_height = frequency_array[i]*0.7;

        // set coordinates
        x = center_x + Math.cos(rads * i) * (radius);
	      y = center_y + Math.sin(rads * i) * (radius);
        x_end = center_x + Math.cos(rads * i)*(radius + bar_height);
        y_end = center_y + Math.sin(rads * i)*(radius + bar_height);

        //draw a bar
        drawBar(x, y, x_end, y_end, bar_width,frequency_array[i]);

    }
    window.requestAnimationFrame(animationLooper);
}

function changeBarColor(mood) {
  switch(mood) {
    case "happy":
      return "rgb(69, 207, 130)";
      break;
    case "rage":
      return "rgb(255, 157, 157)";
      break;
    case "energetic":
      return "rgb(255, 188, 118)";
      break;
    case "chill":
      return "rgb(112, 181, 204)";
      break;
    case "sexy":
      return "rgb(159, 143, 207)";
      break;
    case "bummed":
      return "rgb(67, 102, 122)";
      break;
    default:
      break;
  };
};

// for drawing a bar
function drawBar(x1, y1, x2, y2, width, frequency){
    let defaultColor = `rgb(${frequency}, ${frequency}, 225)`;
    var lineColor;
    (!barColor) ? lineColor = defaultColor: lineColor = barColor;

    ctx.strokeStyle = lineColor;
    ctx.lineWidth = width;
    ctx.globalAlpha = 0.8;
    ctx.beginPath();
    ctx.moveTo(x1,y1);
    ctx.lineTo(x2,y2);
    ctx.stroke();
}


function playerControls(command) {
  switch(command) {
    case "skip":
      loadMetaData(tracks);
      audio.play();
      break;
    case "back":
      loadMetaData(tracks, idx=last);
      audio.play();
      break;
    default:
      break;
  };
};

function udpateProgress(audioElement) {
  progElem = document.getElementById('progressed');
  remElem = document.getElementById('remaining');
  let player = document.getElementsByTagName('audio')[0];
  let prog = player.currentTime;
  let dur = player.duration;
  let rem = dur - prog;
  let ratio = prog / dur;
  let degrees = ratio * 180;
  let css = {
    '-webkit-transform':`rotate(${degrees}deg)`,
    '-moz-transform':`rotate(${degrees}deg)`,
    '-o-transform':`rotate(${degrees}deg)`,
    'transform':`rotate(${degrees}deg)`,
  };
  $('#progress_bar .pie:first').css(css);
  progMins = Math.floor(prog/60);
  progSecs = Math.floor(prog%60);
  remMins = Math.floor(rem/60);
  remSecs = Math.floor(rem%60);
  if((isNaN(remSecs)) || (isNaN(remMins))) {
    remElem.innerHTML = `-0:00`;
  } else if(remSecs < 10) {
    remElem.innerHTML = `-${remMins}:0${remSecs}`;
  } else {
    remElem.innerHTML = `-${remMins}:${remSecs}`;
  };
  if(progSecs < 10) {
    progElem.innerHTML = `${progMins}:0${progSecs}`;
  } else {
    progElem.innerHTML = `${progMins}:${progSecs}`;
  };
};

function randomChoice(arr) {
  return arr[Math.floor(arr.length * Math.random())];
};

function loadMetaData(data, idx=undefined) {
  (idx !== undefined) ? tr = data[idx] : tr = randomChoice(data);

  last = tracks.indexOf(tr);
  prev = tracks[last];
  let title = tr.title;
  let artist = tr.user.username;
  let artist_url = tr.user.permalink_url;
  let track_url = tr.permalink_url;
  let albumArt = tr.artwork_url;
  let placeHolder = '../static/03/3x/13_Album_Cover@3x.png';
  let artDisplay = document.getElementsByClassName("album_art");
  // let artistDisplay = document.getElementById("artist");
  // let trackDisplay = document.getElementById("track");
  let artistUrlElement = document.getElementById("artist_link");
  let trackUrlElement = document.getElementById("track_link");
  if(albumArt !== null) {
    artDisplay[0].style.backgroundImage = `url(${albumArt})`;
  } else {
    artDisplay[0].style.backgroundImage = `url(${placeHolder})`;
  }
  // trackDisplay.children[0].children[0].innerHTML = title.toUpperCase();
  // artistDisplay.children[0].children[0].innerHTML = artist.toUpperCase();
  artistUrlElement.innerHTML = artist.toUpperCase();
  trackUrlElement.innerHTML = title.toUpperCase();
  artistUrlElement.href = artist_url;
  trackUrlElement.href = track_url;
  audio.src = tr.uri + urlString + apiKey;
};

var SoundCloudAPI = {

  init() {
    SC.initialize({client_id: apiKey});
  },

  async loadTracks(mood=undefined) {
    // stream playlist id 124789258
    if(!mood) {
      tracks = await SC.get('/users/114311432/favorites',
                            {limit: 100});
    } else {
      let playlists = await SC.get('/users/114311432/playlists');
      playlists.forEach(function(element) {
      	if(element.permalink == mood) {
      	   let plObjectIndex = (playlists.indexOf(element));
           tracks = playlists[plObjectIndex].tracks;
         };
       });
    };
    loadMetaData(tracks);
    return tracks;
  }

};
