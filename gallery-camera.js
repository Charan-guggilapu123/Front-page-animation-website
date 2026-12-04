(function () {
  'use strict';

  const canvas = document.getElementById('gallery-camera-canvas');
  const section = document.getElementById('gallery-camera-scroll');
  if (!canvas || !section || !window.CameraGallery || !Array.isArray(CONFIG.gallery)) return;

  try {
    const experience = window.CameraGallery.create(canvas, CONFIG.gallery, section);
    const counter = document.getElementById('gallery-camera-counter');
    const cue = section.querySelector('.gallery-camera-scroll-cue');
    const setProgress = experience.setProgress;

    function updateStatus(progressState) {
      if (!counter) return;
      if (progressState.photoIndex === null) {
        counter.textContent = progressState.side === 'back' ? 'CAMERA READY' : 'SCROLL TO TURN';
      } else if (progressState.viewerOpen) {
        counter.textContent = `VIEWING PHOTO ${String(progressState.photoIndex + 1).padStart(2, '0')} / ${String(CONFIG.gallery.length).padStart(2, '0')}`;
      } else {
        const playbackState = progressState.playing ? ' • PLAYING' : '';
        counter.textContent = `PHOTO ${String(progressState.photoIndex + 1).padStart(2, '0')} / ${String(CONFIG.gallery.length).padStart(2, '0')}${playbackState}`;
      }
    }

    experience.setProgress = (progress) => {
      const progressState = setProgress(progress);
      updateStatus(progressState);
      if (cue) {
        cue.textContent = progressState.photoIndex === null
          ? 'SCROLL TO TURN'
          : 'USE THE CAMERA BUTTONS TO EXPLORE';
        cue.classList.toggle('is-hidden', progress > 0.015);
      }
      return progressState;
    };

    experience.setOnStateChange(updateStatus);
    window.cameraExperience = experience;
    experience.setProgress(0);
  } catch (error) {
    console.error('The 3D photo gallery could not be initialized.', error);
    const caption = section.querySelector('.gallery-camera-caption');
    if (caption) caption.textContent = 'THE PHOTO GALLERY IS CURRENTLY UNAVAILABLE.';
  }
})();
