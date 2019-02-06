// /* 2. Query SoundCloud API */

var SoundCloudAPI = {};

SoundCloudAPI.init = function () {
  SC.initialize({
    client_id: '4vW3w2cjmyP60Zw4VGgK8ARmA6Qe0xfv'
  });
};

// SoundCloudAPI.sourceTracks = function() {
//   return SC.get('/users/114311432/favorites', {limit: 100}).then(function(data) {
//     console.log(data);
//     return data;
//   });
//   var tracks = data._result.collection;
//   console.log(data["_result"]["collection"]);
// }


function randomChoice(arr) {
    return arr[Math.floor(arr.length * Math.random())];
}

SoundCloudAPI.loadTracks = function() {
  // stream playlist id 124789258
  SoundCloudAPI.init();
  tracks = SC.get('/users/114311432/favorites', {limit: 100});
  return tracks;
};

var UI = {};

// UI.EnterPress = function() {
//   document.querySelector(".input-search").addEventListener('keyup', function(e) {
//     var input = document.querySelector("input").value;
//     if(e.which === 13) {
//       SoundCloudAPI.getTrack(input);
//     };
//   });
// };
var stream;
let playing = false;
var count = 0;
let last;

// SoundCloudAPI.StreamTrack = function(id) {
//   SC.stream(`/tracks/${id}`).then(function(player){
//     stream = player;
//     stream.play().then(function(){
//       console.log('Playback started!');
//     }).catch(function(e){
//       console.error('Playback rejected. Try calling play() from a user interaction.', e);
//     });
//     stream.on('finish', function() {
//       UI.skip();
//     });
//   });
// };

UI.playPause = function() {
  var url = 'file:///Users/victorvulovic/projects/vixmix/';
  var play = url + 'images/Play.png'
  var pause = url + 'images/Pause.png';
  var imgElem = document.getElementById("playToggle");
  if (count === 0) {
    tr = randomChoice(tracks._result);
    // SoundCloudAPI.StreamTrack(tr);
    SC.stream(`/tracks/${tr.id}`).then(function(player){
      stream = player;
      stream.play().then(function(){
        console.log('Playback started!');
      }).catch(function(e){
        console.error('Playback rejected. Try calling play() from a user interaction.', e);
      });
      stream.on('finish', function() {
        UI.skip();
      });
    });
    playing = true;
    title = tr.title;
    artist = tr.user.username;
    content = document.getElementById('track_info');
    content.innerHTML = `${artist} - ${title}`;
    count +=1;
    imgElem.src = pause;
  }
  if (playing === true) {
    pauseTrack();
    imgElem.src = play;
  } else {
    playTrack();
    imgElem.src = pause;
  };
};

function playTrack() {
  if(!playing) {
    stream.play();
    stream.on('finish', function() {
      UI.skip();
    });
    playing = true;
  }
};

function pauseTrack() {
  if(stream) {
    stream.pause();
    playing = false;
  }
};

UI.EnterPress = function() {
  document.addEventListener('keyup', function(e) {
    if(e.which === 13 || e.which === 32) {
      UI.playPause();
    };
  });
};

UI.SkipShortcut = function() {
  document.addEventListener('keyup', function(e) {
    if(e.which === 39) {
      UI.skip();
    };
  });
};

UI.BackShortcut = function() {
  document.addEventListener('keyup', function(e) {
    if(e.which === 37) {
      UI.back();
    };
  });
};

UI.skip = function() {
  tr = randomChoice(tracks._result);
  last = tracks._result.indexOf(tr);
  SC.stream(`/tracks/${tr.id}`).then(function(player){
    stream = player;
    stream.play().then(function(){
      console.log('Playback started!');
    }).catch(function(e){
      console.error('Playback rejected. Try calling play() from a user interaction.', e);
    });
    stream.on('finish', function() {
      UI.skip();
    });
  });
  playing = true;
  title = tr.title;
  artist = tr.user.username;
  content = document.getElementById('track_info');
  content.innerHTML = `${artist} - ${title}`;
  imgElem = document.getElementById("playToggle");
  imgElem.src = play;
};

UI.back = function() {
  prev = tracks._result[last];
  SC.stream(`/tracks/${prev.id}`).then(function(player){
    stream = player;
    stream.play().then(function(){
      console.log('Playback started!');
    }).catch(function(e){
      console.error('Playback rejected. Try calling play() from a user interaction.', e);
    });
    stream.on('finish', function() {
      UI.skip();
    });
  });
  playing = true;
  title = prev.title;
  artist = tr.user.username;
  content = document.getElementById('track_info');
  content.innerHTML = `${artist} - ${title}`;
};
// SoundCloudAPI.getTrack = function(inputValue) {
//
//   SC.get('/tracks', {
//     q: inputValue
//   }).then(function(tracks) {
//     console.log(tracks);
//     SoundCloudAPI.renderTracks(tracks);
//   });
// };
//

// SoundCloudAPI.init();
// const tracks = SC.get('/users/'+pl, {limit: 100});

// const tracks = SC.get('/users/114311432/favorites', {limit: 100});
// console.log(tracks);
// var trackRes = tracks._result;
// var trackId = randomChoice(tracks._result);
UI.EnterPress();
UI.SkipShortcut();
UI.BackShortcut();
//
// SoundCloudAPI.renderTracks = function(tracks) {
//   var uiCards = document.querySelector('.ui.cards');
//   uiCards.innerHTML = '';
//   tracks.forEach(function(track) {
//     console.log(track)
//     var card = document.createElement("div");
//     card.classList.add('card');
//
//     var imageDiv = document.createElement("div");
//     imageDiv.classList.add("image");
//
//     var image_img = document.createElement("img");
//     image_img.classList.add("image_img");
//     image_img.src = track.artwork_url || 'https://picsum.photos/100/100/?random';
//
//     var content = document.createElement("div");
//     content.classList.add("content");
//
//     var header = document.createElement("div");
//     header.classList.add("header");
//     header.innerHTML = `<a href="${track.permalink_url}" target="_blank">${track.title}</a>`;
//
//     var button = document.createElement("div");
//     button.classList.add("ui", "bottom", "attached", "button", "js-button");
//
//     var icon = document.createElement("i");
//     icon.classList.add("add", "icon");
//
//     var buttonText = document.createElement("span");
//     buttonText.innerHTML = "Add to playlist";
//
//     card.appendChild(imageDiv);
//     imageDiv.appendChild(image_img);
//     content.appendChild(header);
//     card.appendChild(content);
//     button.appendChild(icon);
//     button.appendChild(buttonText);
//     button.addEventListener("click", function() {
//       SoundCloudAPI.getEmbed(track.permalink_url);
//     });
//     card.appendChild(button);
//
//     var searchResults = document.querySelector(".js-search-results");
//     searchResults.appendChild(card);
//   });
// };

// /* 3. Display the cards */
//
//
//
// /* 4. Add to playlist and play */
// SoundCloudAPI.getEmbed = function(trackURL) {
//   SC.oEmbed(trackURL, {
//     auto_play: true
//   }).then(function(embed){
//     console.log('oEmbed response: ', embed);
//
//     var sideBar = document.querySelector('.js-playlist');
//
//     var box = document.createElement('div');
//     box.innerHTML = embed.html;
//
//     sideBar.insertBefore(box, sideBar.firstChild);
//
//     localStorage.setItem('key', sideBar.innerHTML);
//
//   });
// };
//
// var sideBar = document.querySelector('.js-playlist');
// sideBar.innerHTML = localStorage.getItem('key')
