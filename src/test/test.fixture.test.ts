import * as assert from 'assert';
import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import {
  getReflowedText,
  StartEndInfo,
  getLineIndent,
  getStartLine,
  getEndLine,
  Settings,
  getSettings,
  OtherInfo
} from "../testable";
import { MockTextLine } from "./test.helpers.test";

suite('Fixture Reflow', () => {

  test("getReflowedText_compare_before_and_after", () => {
    let debugg = false;
    // debugg = true;
    const fileSuffix = debugg ? "Debug" : "";

    const filePathBefor = path.resolve(__dirname, '../../src/test', `befor${fileSuffix}.md`);
    const filePathAfter = path.resolve(__dirname, '../../src/test', `after${fileSuffix}.md`);
    let linesBefor = fs.readFileSync(filePathBefor, { encoding: 'utf8' }).split(/\r\n|\n/);
    let linesAfter = fs.readFileSync(filePathAfter, { encoding: 'utf8' }).split(/\r\n|\n/);

    if (linesBefor.length === 0 && linesAfter.length === 0) {
      //nothing to test...before and after are equal
      return;
    } else {
      //otherwise both must have at least 1 line
      assert.ok(linesBefor.length > 0);
      assert.ok(linesAfter.length > 0);
    }

    let settings: Settings = getSettings(vscode.workspace.getConfiguration("reflowMarkdown"));
    let updateSettings = (settingsLine: string) => {
      let modifications = JSON.parse(settingsLine.replace(/`/g, ""));
      settings.preferredLineLength         /**/ = modifications.settings.preferredLineLength         /**/ === undefined ? settings.preferredLineLength         /**/ : modifications.settings.preferredLineLength;         
      settings.doubleSpaceBetweenSentences /**/ = modifications.settings.doubleSpaceBetweenSentences /**/ === undefined ? settings.doubleSpaceBetweenSentences /**/ : modifications.settings.doubleSpaceBetweenSentences;
      settings.resizeHeaderDashLines       /**/ = modifications.settings.resizeHeaderDashLines       /**/ === undefined ? settings.resizeHeaderDashLines       /**/ : modifications.settings.resizeHeaderDashLines;
      settings.wrapLongLinks               /**/ = modifications.settings.wrapLongLinks               /**/ === undefined ? settings.wrapLongLinks               /**/ : modifications.settings.wrapLongLinks;
    };

    let nextAfterLineToTest = 0;
    let nextBeforLineToTest = 0;

    while (nextBeforLineToTest < linesBefor.length)
    {
      if (debugg) {
        console.log("--------------------------------------------------------------");                   
        console.log(`nextBeforLineToTest  : ${nextBeforLineToTest}`);
      }
      
      let mockTextLine = new MockTextLine(linesBefor, nextBeforLineToTest);

      // change the settings if we hit one of these lines...
      if (mockTextLine.text.startsWith("`{\"settings\":")) {
        updateSettings(mockTextLine.text.replace(/`/g, ""));
      }
      
      if (debugg) {
        console.log('settings:            : ' + JSON.stringify(settings));
      }

      let o = new OtherInfo();
      let s = getStartLine(mockTextLine.lineAtFunc, mockTextLine);
      let e = getEndLine(mockTextLine.lineAtFunc, mockTextLine, linesBefor.length - 1, o); //max line NUMBER is line COUNT minus 1
      o.indents = getLineIndent(s.firstNonWhitespaceCharacterIndex, s.text);
  
      let sei: StartEndInfo = {
        lineStart: s.lineNumber,
        lineEnd: e.lineNumber,
        otherInfo: o
      };

      if (debugg) {
        console.log(`sei                  : ${JSON.stringify(sei)}`);
      }

      let text = linesBefor.slice(sei.lineStart, sei.lineEnd + 1).join("\r\n");
      let reflowedText = getReflowedText(sei, text, settings);

      // now take the reflowed text, split it on the LF delimeters, and loop and compare with the lines after 
      let reflowedLines = reflowedText.split(/\n/);

      if (debugg) {
        console.log(`reflowedLines.length : ${reflowedLines.length}`);
      }

      for (let i = 0; i < reflowedLines.length; i++)
      {
        if (debugg) {
          let iStr = "0".repeat(4 - i.toString().length) + i.toString();
          let nStr = "0".repeat(4 - nextAfterLineToTest.toString().length) + nextAfterLineToTest.toString();
          console.log(`nextAfterLineToTest  : ${nextAfterLineToTest}`);
          console.log(`reflowedLines[${iStr}]+x: ${reflowedLines[i]}x`);
          console.log(`linesAfter[${nStr}]+x   : ${linesAfter[nextAfterLineToTest]}x`);
        }

        assert.equal(linesAfter[nextAfterLineToTest] !== undefined, true, "befor.md has more lines than expected...are there trailing CRLFs?");

        const actual = reflowedLines[i];
        const expect = linesAfter[nextAfterLineToTest];
        const messge = `LINES DON'T MATCH!\n${actual}\n${expect}`;
        assert.equal(actual, expect, messge);

        nextAfterLineToTest++;
      }

      nextBeforLineToTest = sei.lineEnd + 1;
    }

    if (debugg) {
      console.log("--------------------------------------------------------------");
    }

    assert.equal(linesAfter.length, nextAfterLineToTest, "after.md has more lines than expected...are there trailing CRLFs?");
  });

});
