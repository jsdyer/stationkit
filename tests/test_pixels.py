"""Cross-check the exported Python OLED against the web renderer."""
import contextlib
import io
import json
from pathlib import Path
import subprocess
import unittest
from unittest.mock import patch


class Bitmap:
    def fill(self,value):
        self.frame=[value]*(128*64)

    def fill_rect(self,x,y,w,h,value):
        assert x>=0 and y>=0 and x+w<=128 and y+h<=64
        for i in range(y,y+h):
            for j in range(x,x+w):
                self.frame[i*128+j]=value

    def show(self):
        pass


class PreviewTests(unittest.TestCase):
    def test_pi_matches_browser_for_all_saved_reports(self):
        root=Path(__file__).resolve().parents[1]
        frames=json.loads(subprocess.check_output(['node','tests/frames.mjs'],cwd=root))
        self.assertTrue(frames)
        for frame in frames:
            namespace={'__name__':'offline'}
            exec(compile(frame['py'],'station.py','exec'),namespace)
            display=Bitmap()
            with contextlib.redirect_stdout(io.StringIO()),patch('time.time',return_value=frame['now']/1000):
                observation=namespace['reading'](frame['p'])
                namespace['show'](display,observation,frame['status'])
            self.assertEqual(display.frame,frame['bitmap'],frame['status'])
