window.Madu = window.Madu || {};

(function () {
  var steps = [
    { num: 1, label: "Apertura" },
    { num: 2, label: "Modelo" },
    { num: 3, label: "Productos" },
    { num: 4, label: "Dimensiones" },
    { num: 5, label: "Resumen" },
  ];

  Madu.Stepper = {
    render: function () {
      var container = document.getElementById("madu-stepper");
      if (!container) return;

      var current = Madu.State.get("step");
      var parts = [];

      for (var i = 0; i < steps.length; i++) {
        var s = steps[i];
        var num = s.num;
        var active = current === num;
        var completed = Madu.State.canComplete(num) && num < current;
        var disabled = !Madu.State.canGoTo(num);

        var cls = "madu-stepper__step";
        if (active) cls += " madu-stepper__step--active";
        if (completed) cls += " madu-stepper__step--completed";
        if (disabled) cls += " madu-stepper__step--disabled";

        var content = completed ? "✓" : num;

        parts.push(
          '<div class="' +
            cls +
            '" data-step="' +
            num +
            '">' +
            '<span class="madu-stepper__number">' +
            content +
            "</span>" +
            "<span>" +
            Madu.Util.esc(s.label) +
            "</span>" +
            "</div>"
        );

        if (i < steps.length - 1) {
          var connCls = "madu-stepper__connector";
          if (completed && !active) connCls += " madu-stepper__connector--completed";
          parts.push('<div class="' + connCls + '"></div>');
        }
      }

      container.innerHTML = parts.join("");
    },

    refresh: function () {
      Madu.Stepper.render();
    },

    goTo: function (num) {
      if (!Madu.State.canGoTo(num)) return;
      Madu.State.set("step", num);
      Madu.App.render();
    },
  };
})();
