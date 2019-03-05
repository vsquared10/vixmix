$(document).ready(() => {

  SoundCloudAPI.loadTracks();

  $('.play').on('click', () => {
    audio.paused ? vizPlay() : audio.pause();
    $('.play, .pause').toggleClass("play pause");
  });

  $(document).on('keyup', (e) => {
    if(e.which === 13 || e.which === 32) {
      audio.paused ? vizPlay() : audio.pause();
      $('.play, .pause').toggleClass("play pause");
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
    alert(e.currentTarget.id + " playlist load.");
  });

  // $('.progress').on('click', (e) => {
  //   alert(`${e.pageX}, ${e.pageY}`);
  // });

  $("audio").on('ended', function() {
    playerControls("skip");
  });

});

var canvas, ctx, center_x, center_y, radius, bars,
    x_end, y_end, bar_height, bar_width,
    frequency_array;
const apiKey = "4vW3w2cjmyP60Zw4VGgK8ARmA6Qe0xfv";
const urlString = "/stream?client_id=";
let last;
let prev;

bars = 400;
bar_width = 2;

audio = new Audio();
audio.setAttribute("ontimeupdate", "udpateProgress()");
audio.setAttribute("crossorigin", "anonymous");
document.body.appendChild(audio);


function vizPlay(){
    context = new (window.AudioContext || window.webkitAudioContext)();
    analyser = context.createAnalyser();

    source = context.createMediaElementSource(audio);
    source.connect(analyser);
    analyser.connect(context.destination);


    frequency_array = new Uint8Array(analyser.frequencyBinCount);

    audio.play();
    animationLooper();
}

function animationLooper(){

    // set to the size of device
    canvas = document.getElementById("renderer");
    bgSize = document.getElementsByClassName("bg")[0];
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

// for drawing a bar
function drawBar(x1, y1, x2, y2, width, frequency){

    var lineColor = "rgb(" + frequency + ", " + frequency + ", " + 205 + ")";

    ctx.strokeStyle = lineColor;
    ctx.lineWidth = width;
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
  }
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
  let artDisplay = document.getElementsByClassName("album_art");
  let artistDisplay = document.getElementById("artist");
  let trackDisplay = document.getElementById("track");
  let artistUrlElement = document.getElementById("artist_link");
  let trackUrlElement = document.getElementById("track_link");
  artDisplay[0].style.backgroundImage = `url(${albumArt})`;
  trackDisplay.children[0].children[0].innerHTML = title;
  artistDisplay.children[0].children[0].innerHTML = artist;
  artistUrlElement.href = artist_url;
  trackUrlElement.href = track_url;
  audio.src = tr.uri + urlString + apiKey;
};

var SoundCloudAPI = {

  init() {
    SC.initialize({client_id: apiKey});
  },

  async loadTracks() {
    // stream playlist id 124789258
    this.init();
    tracks = await SC.get('/users/114311432/favorites', {limit: 100});
    loadMetaData(tracks);
    return tracks;
  }

};
