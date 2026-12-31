# {{ text | ink_icons }} puts the icons of the site in place of the emojis it has one for. The others stay as they are.
# To add one, draw it in _includes/icons/ in a 64 by 64 box: ink by default, class="red" for the accent.
module InkIcons
  ICONS = {
    "🇮🇹" => ["italy", "Italian"],
    "🇺🇸" => ["usa", "American"],
    "🍏" => ["apple", "Apple"],
    "🎥" => ["film", "movies"],
    "🤺" => ["fencing", "fencing"],
    "🎾" => ["tennis", "tennis"],
    "🛫" => ["travel", "traveling"],
    "🌊" => ["sea", "the ocean"],
  }.freeze

  def ink_icons(text)
    folder = @context.registers[:site].in_source_dir("_includes", "icons")
    text.to_s.gsub(Regexp.union(ICONS.keys)) do |emoji|
      name, label = ICONS[emoji]
      svg = File.read(File.join(folder, "#{name}.svg")).strip
      svg.sub("<svg", %(<svg class="icon" role="img" aria-label="#{label}"))
    end
  end
end

Liquid::Template.register_filter(InkIcons)
