import pytest
from pulseguard.video_io import VideoValidationError, validate_video


def test_missing_file_raises():
    with pytest.raises(VideoValidationError, match="could not be found"):
        validate_video("nonexistent_video_12345.mp4")


def test_unsupported_extension_raises(tmp_path):
    bad_file = tmp_path / "clip.txt"
    bad_file.write_text("not a video")
    with pytest.raises(VideoValidationError, match="Unsupported format"):
        validate_video(str(bad_file))
