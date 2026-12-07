import * as assert from 'assert';
import { makeSettings, reflowAll } from "./test.helpers.test";

// With doubleSpaceBetweenSentences on, a period does not always end a
// sentence: a word in the abbreviation list, and a word followed by a
// lowercase word, are followed by one space instead of two. The
// doubleSpaceBetweenSentencesAbbreviationsToIgnore setting holds the
// abbreviation list; setting it replaces the built-in list.
suite('Sentence-End Abbreviations', function () {

  test("double_space_keeps_one_space_after_a_listed_abbreviation", () => {
    const settings = makeSettings({ doubleSpaceBetweenSentences: true });
    assert.deepStrictEqual(
      reflowAll(["Mr. Smith went home. He slept."], settings),
      ["Mr. Smith went home.  He slept."]);
  });

  test("double_space_keeps_one_space_before_a_lowercase_word", () => {
    const settings = makeSettings({ doubleSpaceBetweenSentences: true });
    assert.deepStrictEqual(
      reflowAll(["The show ended. then the lights came up."], settings),
      ["The show ended. then the lights came up."]);
  });

  test("double_space_puts_two_spaces_after_an_unlisted_word_before_a_capital", () => {
    const settings = makeSettings({ doubleSpaceBetweenSentences: true });
    assert.deepStrictEqual(
      reflowAll(["He went home. She slept."], settings),
      ["He went home.  She slept."]);
  });

  test("double_space_puts_two_spaces_after_exclamation_and_question_marks", () => {
    const settings = makeSettings({ doubleSpaceBetweenSentences: true });
    assert.deepStrictEqual(
      reflowAll(["Watch out! He fell down. Really? Yes he did."], settings),
      ["Watch out!  He fell down.  Really?  Yes he did."]);
  });

  test("abbreviations_to_ignore_are_followed_by_one_space", () => {
    const settings = makeSettings({ doubleSpaceBetweenSentences: true, abbreviationsToIgnore: ["Capt."] });
    assert.deepStrictEqual(
      reflowAll(["Capt. Kirk spoke. He listened."], settings),
      ["Capt. Kirk spoke.  He listened."]);
  });

  test("abbreviations_to_ignore_match_case_insensitively", () => {
    const settings = makeSettings({ doubleSpaceBetweenSentences: true, abbreviationsToIgnore: ["capt."] });
    assert.deepStrictEqual(
      reflowAll(["Capt. Kirk spoke. He listened."], settings),
      ["Capt. Kirk spoke.  He listened."]);
  });

  test("abbreviations_missing_from_the_list_are_followed_by_two_spaces", () => {
    const settings = makeSettings({ doubleSpaceBetweenSentences: true, abbreviationsToIgnore: ["Dr."] });
    assert.deepStrictEqual(
      reflowAll(["Mr. Smith went home. He slept."], settings),
      ["Mr.  Smith went home.  He slept."]);
  });

  test("single_space_everywhere_when_double_space_is_off", () => {
    const settings = makeSettings({ doubleSpaceBetweenSentences: false });
    assert.deepStrictEqual(
      reflowAll(["Mr. Smith went home. He slept."], settings),
      ["Mr. Smith went home. He slept."]);
  });
});
